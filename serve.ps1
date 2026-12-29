# PressForge - tiny local web server. Listens on localhost only and serves this folder.
param([int]$Port = 8321, [switch]$Open)
$root = [IO.Path]::GetFullPath($PSScriptRoot)
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.svg'='image/svg+xml'; '.json'='application/json'; '.png'='image/png'; '.txt'='text/plain; charset=utf-8'; '.md'='text/plain; charset=utf-8' }
$url = "http://localhost:$Port/"
function Open-App {
    $edge = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction SilentlyContinue).'(default)'
    if ($edge) { Start-Process $edge "--app=${url}app/index.html" } else { Start-Process "${url}app/index.html" }
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($url)
try { $listener.Start() } catch {
    Write-Host "Port $Port is already in use - PressForge is probably running."
    if ($Open) { Open-App }
    exit
}
Write-Host "PressForge is running at ${url}app/index.html  (close this window to stop)"
if ($Open) { Open-App }
while ($listener.IsListening) {
    $ctx = $listener.GetContext(); $res = $ctx.Response
    try {
        $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
        if ($rel -eq '') { $res.Redirect('/app/index.html'); continue }
        $path = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $rel))
        if ($path.StartsWith($root + '\') -and [IO.File]::Exists($path)) {
            $bytes = [IO.File]::ReadAllBytes($path)
            $type = $types[[IO.Path]::GetExtension($path).ToLower()]
            $res.ContentType = $(if ($type) { $type } else { 'application/octet-stream' })
            $res.Headers['Cache-Control'] = 'no-cache'
            $res.ContentLength64 = $bytes.Length
            if ($ctx.Request.HttpMethod -ne 'HEAD') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
        } else { $res.StatusCode = 404 }
    } catch { try { $res.StatusCode = 500 } catch {} } finally { try { $res.Close() } catch {} }
}
