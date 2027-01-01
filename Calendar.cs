using System;
using System.Net;
using System.Net.Http;
using System.Net.Sockets;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Globalization;
using Map=System.Collections.Generic.Dictionary<string,object>;

sealed class CalendarClient {
    readonly JavaScriptSerializer json=new JavaScriptSerializer {MaxJsonLength=8000000};
    readonly HttpClient http=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(25)};
    readonly string file;
    Map account=new Map();
    string token;
    DateTime expires;
    const string api="https://www.googleapis.com/calendar/v3/";
    public CalendarClient(string folder){
        file=Path.Combine(folder,"google.bin");
        if(File.Exists(file))try{
            account=Read(Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser)));
        }catch{account=new Map();}
    }
    Map Read(string text){return json.Deserialize<Map>(text);}
    static string Get(Map m,string key){return m!=null&&m.ContainsKey(key)?Convert.ToString(m[key],CultureInfo.InvariantCulture):"";}
    static string E(string v){return Uri.EscapeDataString(v);}
    static string B64(byte[] b){return Convert.ToBase64String(b).TrimEnd('=').Replace('+','-').Replace('/','_');}
    static string RandomText(){byte[] b=new byte[32];using(var r=RandomNumberGenerator.Create())r.GetBytes(b);return B64(b);}
    void Store(){
        var bytes=ProtectedData.Protect(Encoding.UTF8.GetBytes(json.Serialize(account)),null,DataProtectionScope.CurrentUser);
        File.WriteAllBytes(file,bytes);
    }
    async Task<Map> Exchange(Dictionary<string,string> data){
        using(var response=await http.PostAsync("https://oauth2.googleapis.com/token",new FormUrlEncodedContent(data))){
            if(!response.IsSuccessStatusCode)throw new ApplicationException("Google не подтвердил вход. Проверь клиент Desktop app и подключись заново.");
            return Read(await response.Content.ReadAsStringAsync());
        }
    }
    void Access(Map m){token=Get(m,"access_token");expires=DateTime.UtcNow.AddSeconds(Convert.ToInt32(m["expires_in"])-90);}
    async Task Login(){
        Map client;
        using(var picker=new OpenFileDialog{Title="Выбери JSON клиента Google · Desktop app",Filter="Google OAuth (*.json)|*.json"}){
            if(picker.ShowDialog()!=DialogResult.OK)return;
            try{client=(Map)Read(File.ReadAllText(picker.FileName))["installed"];}
            catch{throw new ApplicationException("Нужен JSON OAuth-клиента типа Desktop app.");}
        }
        string id=Get(client,"client_id"),secret=Get(client,"client_secret");
        if(!id.EndsWith(".apps.googleusercontent.com")||secret=="")throw new ApplicationException("Проверь JSON клиента Google.");
        string state=RandomText(),verifier=RandomText(),challenge;
        using(var sha=SHA256.Create())challenge=B64(sha.ComputeHash(Encoding.ASCII.GetBytes(verifier)));
        var listener=new TcpListener(IPAddress.Loopback,0);
        listener.Start();
        string redirect="http://127.0.0.1:"+((IPEndPoint)listener.LocalEndpoint).Port+"/";
        string code="";
        try{
            Process.Start(new ProcessStartInfo("https://accounts.google.com/o/oauth2/v2/auth?response_type=code&prompt=consent&access_type=offline&client_id="+E(id)+"&redirect_uri="+E(redirect)+"&state="+state+"&code_challenge_method=S256&code_challenge="+challenge+"&scope="+E(scopes)){UseShellExecute=true});
            var timeout=Task.Delay(300000);
            while(code==""){
                var accept=listener.AcceptTcpClientAsync();
                if(await Task.WhenAny(accept,timeout)!=accept)throw new ApplicationException("Время входа истекло. Попробуй ещё раз.");
                using(var conn=await accept)
                using(var stream=conn.GetStream())
                using(var reader=new StreamReader(stream)){
                    var line=reader.ReadLineAsync();
                    if(await Task.WhenAny(line,Task.Delay(4000))!=line)continue;
                    string request=await line;
                    if(request==null||!request.StartsWith("GET /?"))continue;
                    var q=System.Web.HttpUtility.ParseQueryString(new Uri(redirect+request.Split(' ')[1].Substring(1)).Query);
                    if(q["state"]!=state)continue;
                    code=q["code"]??"";
                    var bytes=Encoding.UTF8.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/plain; charset=utf-8\r\nConnection: close\r\n\r\nВернись в приложение Пульс. Эту вкладку можно закрыть.");
                    await stream.WriteAsync(bytes,0,bytes.Length);
                    if(code=="")throw new ApplicationException("Вход отменён.");
                }
            }
        }finally{listener.Stop();}
        var result=await Exchange(new Dictionary<string,string>{{"client_id",id},{"client_secret",secret},{"code",code},{"redirect_uri",redirect},{"grant_type","authorization_code"},{"code_verifier",verifier}});
        if(Get(result,"refresh_token")=="")throw new ApplicationException("Google не выдал постоянный доступ. Повтори вход.");
        account=new Map{{"id",id},{"secret",secret},{"refresh",result["refresh_token"]}};
        Access(result);Store();
    }
    const string scopes="https://www.googleapis.com/auth/calendar.events.owned";
    const string route="calendars/primary/events";
    async Task<Map> Request(string url,string method="GET",Map body=null,string etag=null){
        if(String.IsNullOrEmpty(token)||expires<=DateTime.UtcNow){
            Access(await Exchange(new Dictionary<string,string>{{"client_id",Get(account,"id")},{"client_secret",Get(account,"secret")},{"grant_type","refresh_token"},{"refresh_token",Get(account,"refresh")}}));
        }
        using(var req=new HttpRequestMessage(new HttpMethod(method),api+url)){
            req.Headers.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",token);
            if(etag!=null)req.Headers.Add("If-Match",etag);
            if(body!=null)req.Content=new StringContent(json.Serialize(body),Encoding.UTF8,"application/json");
            using(var res=await http.SendAsync(req)){
                if(res.StatusCode==HttpStatusCode.PreconditionFailed)throw new ApplicationException("Событие уже изменилось. Обнови календарь и проверь данные.");
                if(!res.IsSuccessStatusCode)throw new ApplicationException("Google Calendar · "+(int)res.StatusCode+". Проверь разрешения, подключение и доступ к событию.");
                return Read(await res.Content.ReadAsStringAsync());
            }
        }
    }
    static string Stamp(DateTime dt){return new DateTimeOffset(dt).ToString("yyyy-MM-dd'T'HH:mm:sszzz",CultureInfo.InvariantCulture);}
    static DateTime Day(string d){return DateTime.ParseExact(d,"yyyy-MM-dd",CultureInfo.InvariantCulture);}
    static string Local(Map m){
        if(Get(m,"date")!="")return Get(m,"date");
        return DateTimeOffset.Parse(Get(m,"dateTime"),CultureInfo.InvariantCulture).ToLocalTime().ToString("yyyy-MM-dd'T'HH:mm",CultureInfo.InvariantCulture);
    }
    static Map Event(Map m){
        return new Map{{"id",m["id"]},{"name",Get(m,"summary")},{"start",Local((Map)m["start"])},{"end",Local((Map)m["end"])},{"etag",Get(m,"etag")},{"edit",Get(m,"eventType")=="default"&&!m.ContainsKey("attendees")&&!m.ContainsKey("recurringEventId")&&m.ContainsKey("organizer")&&Get((Map)m["organizer"],"self")=="True"&&((Map)m["start"]).ContainsKey("dateTime")}};
    }
    async Task<List<Map>> Week(string day){
        var from=Day(day);
        var list=new List<Map>();
        string page="";
        do{
            var data=await Request(route+"?singleEvents=true&orderBy=startTime&maxResults=250&timeMin="+E(Stamp(from))+"&timeMax="+E(Stamp(from.AddDays(7)))+"&fields="+E("nextPageToken,items(id,summary,start,end,etag,eventType,attendees(id),recurringEventId,organizer(self))")+"&pageToken="+E(page));
            if(data.ContainsKey("items"))foreach(Map item in (object[])data["items"])list.Add(Event(item));
            page=Get(data,"nextPageToken");
        }while(page!="");
        return list;
    }
    async Task<Map> Write(Map input){
        string id=Get(input,"id"),title=Get(input,"name");
        var from=DateTime.ParseExact(Get(input,"start"),"yyyy-MM-dd'T'HH:mm",CultureInfo.InvariantCulture);
        int minutes=Convert.ToInt32(input["plan"]);
        if(minutes<1||minutes>1440||String.IsNullOrWhiteSpace(title)||TimeZoneInfo.Local.IsInvalidTime(from))throw new ApplicationException("Укажи название, корректное время и длительность до суток.");
        string url=route,etag=null;
        if(id!=""){
            if(!System.Text.RegularExpressions.Regex.IsMatch(id,"^[a-zA-Z0-9_-]+$"))throw new ApplicationException("Некорректное событие.");
            url+="/"+E(id);
            var prior=Event(await Request(url));
            if(!(bool)prior["edit"]||Get(prior,"etag")!=Get(input,"etag"))throw new ApplicationException("Событие изменилось или доступно только для просмотра. Обнови календарь.");
            etag=Get(prior,"etag");
        }
        if(MessageBox.Show(title+"\n"+from.ToString("dd.MM.yyyy HH:mm")+" · "+minutes+" мин\n\n"+(id==""?"Добавить в основной Google Календарь?":"Изменить событие в основном Google Календаре?"),"Пульс",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return null;
        return Event(await Request(url,id==""?"POST":"PATCH",new Map{{"summary",title},{"start",new Map{{"dateTime",Stamp(from)}}},{"end",new Map{{"dateTime",Stamp(from.AddMinutes(minutes))}}}},etag));
    }
    bool busy;
    public async Task<string> Handle(string message){
        var output=new Map();
        if(busy)return null;
        busy=true;
        try{
            Map input=Read(message);
            string action=Get(input,"action");
            output["action"]=action;
            if(action=="login")await Login();
            if(action=="disconnect"){
                if(File.Exists(file))File.Delete(file);
                account.Clear();token=null;
            }
            if(account.ContainsKey("refresh")){
                if(action=="list"||action=="login"){
                    output["week"]=input["week"];
                    output["items"]=await Week(Get(input,"week"));
                }
                if(action=="write"){
                    output["task"]=input["task"];
                    output["event"]=await Write(input);
                }
            }
        }catch(ApplicationException ex){output["error"]=ex.Message;}
        catch(Exception){output["error"]="Не удалось выполнить запрос. Проверь интернет, настройки Google и повтори попытку.";}
        finally{busy=false;}
        output["connected"]=account.ContainsKey("refresh");
        return json.Serialize(output);
    }
}
