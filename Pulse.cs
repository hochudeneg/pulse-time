using System;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
[assembly:System.Reflection.AssemblyVersion("0.0.3.0")]
class Pulse : Form {
    readonly WebView2 web = new WebView2();
    readonly bool test;
    bool fullScreen;
    System.Drawing.Rectangle savedBounds;
    FormWindowState savedState;
    FormBorderStyle savedBorder;
    void ToggleFullScreen(){
        if(!fullScreen){
            var screen=Screen.FromControl(this).Bounds;
            savedState=WindowState;
            savedBounds=savedState==FormWindowState.Normal?Bounds:RestoreBounds;
            savedBorder=FormBorderStyle;
            WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None;
            Bounds=screen;
        }else{
            WindowState=FormWindowState.Normal;
            FormBorderStyle=savedBorder;
            Bounds=savedBounds;
            WindowState=savedState;
        }
        fullScreen=!fullScreen;
    }
    protected override bool ProcessCmdKey(ref Message msg,Keys keyData){
        if(keyData!=Keys.F11)return base.ProcessCmdKey(ref msg,keyData);
        if((msg.LParam.ToInt64()&(1L<<30))==0)ToggleFullScreen();
        return true;
    }
    Pulse(bool check) {
        test=check;
        Text="Пульс · 0.0.3";
        Width=1320; Height=940; MinimumSize=new System.Drawing.Size(400,540);
        Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        if(test){Opacity=0; ShowInTaskbar=false;}
        web.Dock=DockStyle.Fill;
        web.DefaultBackgroundColor=System.Drawing.Color.FromArgb(12,12,19);
        Controls.Add(web);
        Shown+=Open;
    }
    async void Open(object sender,EventArgs args){
        try {
            string folder=test?Path.Combine(Path.GetTempPath(),"PulseTest"+Guid.NewGuid()):Path.Combine(Application.StartupPath,"Данные");
            var env=await CoreWebView2Environment.CreateAsync(null,folder,null);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            await core.AddScriptToExecuteOnDocumentCreatedAsync(@"
                window.addEventListener('keydown', function(e){
                    if(e.key!=='F11'||e.altKey||e.ctrlKey||e.shiftKey||e.metaKey)return;
                    e.preventDefault();
                    if(!e.repeat)window.chrome.webview.postMessage({action:'fullscreen'});
                },true);");
            core.SetVirtualHostNameToFolderMapping("pulse.example",Path.Combine(Application.StartupPath,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting+=(s,e)=>{if(!e.Uri.StartsWith("https://pulse.example/"))e.Cancel=true;};
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            var calendar=new CalendarClient(folder);
            core.WebMessageReceived+=async(s,e)=>{
                if(e.Source!="https://pulse.example/index.html")return;
                if(e.WebMessageAsJson=="{\"action\":\"fullscreen\"}"){ToggleFullScreen();return;}
                var reply=await calendar.Handle(e.WebMessageAsJson);
                if(reply!=null&&!web.IsDisposed)core.PostWebMessageAsJson(reply);
            };
            if(test) core.NavigationCompleted+=async(s,e)=>{
                var ok=await core.ExecuteScriptAsync("!!document.querySelector('.profile-card') && !!document.querySelector('[data-act=\"view:tasks\"]') && !!localStorage.getItem('ritm-week-v1')");
                Environment.ExitCode=ok=="true"?0:2;
                var previous=Bounds;
                var monitor=Screen.FromControl(this).Bounds;
                await core.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F11',bubbles:true}))");
                await System.Threading.Tasks.Task.Delay(250);
                if(!fullScreen||Bounds!=monitor||FormBorderStyle!=FormBorderStyle.None)Environment.ExitCode=3;
                await core.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{key:'F11',bubbles:true}))");
                await System.Threading.Tasks.Task.Delay(250);
                if(fullScreen||Bounds!=previous)Environment.ExitCode=4;
                Close();
            };
            core.Navigate("https://pulse.example/index.html");
        } catch(Exception ex) {
            Environment.ExitCode=1;
            if(test)File.WriteAllText("smoke.log",ex.ToString());else MessageBox.Show(ex.Message,"Пульс");
            Close();
        }
    }
    [STAThread] static void Main(string[] args){
        System.Net.ServicePointManager.SecurityProtocol |= System.Net.SecurityProtocolType.Tls12;
        Application.EnableVisualStyles();
        Application.Run(new Pulse(args.Length>0 && args[0]=="--test"));
    }
}




