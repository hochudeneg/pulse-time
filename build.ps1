$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$web='../Windows/web'
New-Item -ItemType Directory -Force $web,'../Браузер' | Out-Null
$js=Get-Content app.js -Raw -Encoding utf8
if(Test-Path personal.js){$js=$js.Replace('const initial=[]; // LOCAL_PLAN',(Get-Content personal.js -Raw -Encoding utf8))}
$css=Get-Content style.css -Raw -Encoding utf8
$html=(Get-Content index.html -Raw -Encoding utf8).Replace('<link rel="stylesheet" href="style.css">',"<style>$css</style>").Replace('<script src="app.js"></script>',"<script>$js</script>")
Set-Content '../Браузер/Пульс.html' -Value $html -Encoding utf8
$calendar=Get-Content calendar.js -Raw -Encoding utf8
$html=$html.Replace('</body>',"<script>$calendar</script></body>")
Set-Content "$web/index.html" -Value ($html.Replace('в этом браузере на устройстве','в папке «Данные» рядом с Пульс.exe')) -Encoding utf8
if($env:WEBVIEW2_SDK){
  Copy-Item "$env:WEBVIEW2_SDK/lib/net462/Microsoft.Web.WebView2.Core.dll","$env:WEBVIEW2_SDK/lib/net462/Microsoft.Web.WebView2.WinForms.dll","$env:WEBVIEW2_SDK/runtimes/win-x64/native/WebView2Loader.dll" -Destination ../Windows
}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /win32icon:Pulse.ico /out:../Windows/Пульс.exe /reference:../Windows/Microsoft.Web.WebView2.Core.dll /reference:../Windows/Microsoft.Web.WebView2.WinForms.dll /reference:System.Net.Http.dll /reference:System.Security.dll /reference:System.Web.dll /reference:System.Web.Extensions.dll Pulse.cs Calendar.cs
if($LASTEXITCODE){throw 'Build failed'}


