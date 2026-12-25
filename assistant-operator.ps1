param(
    [int]$Port = 8787,
    [string]$Token = ""
)

$ErrorActionPreference = "Stop"
$RootDir = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$Prefix = "http://127.0.0.1:$Port/"

# Strict safe allowlist of Windows apps / URI schemes for voice launching
$AllowedApps = @{
    "calculator"    = "calc.exe"
    "calc"          = "calc.exe"
    "calc.exe"      = "calc.exe"
    "notepad"       = "notepad.exe"
    "notes"         = "notepad.exe"
    "notepad.exe"   = "notepad.exe"
    "explorer"      = "explorer.exe"
    "file explorer" = "explorer.exe"
    "files"         = "explorer.exe"
    "explorer.exe"  = "explorer.exe"
    "chrome"        = "chrome"
    "edge"          = "msedge"
    "msedge"        = "msedge"
    "browser"       = "msedge"
    "chrome / web"  = "msedge"
    "vs code"       = "code"
    "vscode"        = "code"
    "code"          = "code"
    "camera"        = "microsoft.windows.camera:"
    "clock"         = "ms-clock:"
    "clock & timer" = "ms-clock:"
    "settings"      = "ms-settings:"
    "paint"         = "mspaint.exe"
    "task manager"  = "taskmgr.exe"
    "spotify"       = "spotify:"
    "whatsapp"      = "whatsapp:"
    "telegram"      = "tg:"
    "zoom"          = "zoommtg:"
    "calendar"      = "outlookcal:"
    "youtube"       = "https://www.youtube.com"
    "gmail"         = "https://mail.google.com"
    "google maps"   = "https://maps.google.com"
    "netflix"       = "https://www.netflix.com"
}

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".ico"  = "image/x-icon"
    ".woff2"= "font/woff2"
}

$WshShell = New-Object -ComObject WScript.Shell

function Send-Json($Response, [int]$StatusCode, $Object) {
    $json = $Object | ConvertTo-Json -Compress
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
    $Response.StatusCode = $StatusCode
    $Response.ContentType = "application/json; charset=utf-8"
    $Response.ContentLength64 = $bytes.Length
    $Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $Response.OutputStream.Close()
}

function Send-MediaKey([string]$KeyChar) {
    $WshShell.SendKeys($KeyChar)
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Personal AI Assistant - Windows PC / Laptop Operator" -ForegroundColor Green
Write-Host " Running locally at: $Prefix" -ForegroundColor Yellow
if ($Token) {
    Write-Host " Shared Token Security: ENABLED" -ForegroundColor Green
} else {
    Write-Host " Localhost-only binding (127.0.0.1). Press Ctrl+C to stop." -ForegroundColor Gray
}
Write-Host "==========================================================" -ForegroundColor Cyan

# Auto-open default browser
Start-Process $Prefix | Out-Null

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response

        # Strict localhost CORS headers
        $Response.Headers.Add("Access-Control-Allow-Origin", "http://127.0.0.1:$Port")
        $Response.Headers.Add("Access-Control-Allow-Headers", "Content-Type, X-Assistant-Token")
        $Response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

        if ($Request.HttpMethod -eq "OPTIONS") {
            $Response.StatusCode = 204
            $Response.Close()
            continue
        }

        $Path = $Request.Url.AbsolutePath

        # API Endpoints
        if ($Path.StartsWith("/api/")) {
            if ($Token -and $Request.Headers["X-Assistant-Token"] -ne $Token) {
                Send-Json $Response 401 @{ ok = $false; error = "Invalid token" }
                continue
            }

            $BodyText = ""
            if ($Request.HasEntityBody) {
                $Reader = New-Object System.IO.StreamReader($Request.InputStream, [System.Text.Encoding]::UTF8)
                $BodyText = $Reader.ReadToEnd()
                $Reader.Close()
            }
            $Payload = $null
            if ($BodyText) {
                try { $Payload = $BodyText | ConvertFrom-Json } catch {}
            }

            if ($Path -eq "/api/ping") {
                Send-Json $Response 200 @{
                    ok = $true
                    os = "Windows"
                    version = "1.0.0"
                    host = $env:COMPUTERNAME
                }
                continue
            }

            if ($Path -eq "/api/open-app") {
                $appName = if ($Payload -and $Payload.name) { $Payload.name.ToString().ToLower().Trim() } else { "" }
                $cmdReq  = if ($Payload -and $Payload.command) { $Payload.command.ToString().Trim() } else { "" }

                $target = $null
                if ($AllowedApps.ContainsKey($appName)) {
                    $target = $AllowedApps[$appName]
                } elseif ($AllowedApps.ContainsKey($cmdReq.ToLower())) {
                    $target = $AllowedApps[$cmdReq.ToLower()]
                } elseif ($cmdReq -match '^https?://') {
                    $target = $cmdReq
                }

                if ($target) {
                    try {
                        Start-Process $target
                        Send-Json $Response 200 @{ ok = $true; launched = $target }
                    } catch {
                        Send-Json $Response 500 @{ ok = $false; error = $_.Exception.Message }
                    }
                } else {
                    Send-Json $Response 403 @{ ok = $false; error = "App not in operator allowlist: $appName" }
                }
                continue
            }

            if ($Path -eq "/api/volume") {
                $dir = if ($Payload -and $Payload.direction) { $Payload.direction.ToString().ToLower() } else { "" }
                if ($dir -eq "up") {
                    Send-MediaKey ([char]175); Send-MediaKey ([char]175)
                    Send-Json $Response 200 @{ ok = $true; action = "volume-up" }
                } elseif ($dir -eq "down") {
                    Send-MediaKey ([char]174); Send-MediaKey ([char]174)
                    Send-Json $Response 200 @{ ok = $true; action = "volume-down" }
                } elseif ($dir -eq "mute") {
                    Send-MediaKey ([char]173)
                    Send-Json $Response 200 @{ ok = $true; action = "volume-mute" }
                } else {
                    Send-Json $Response 400 @{ ok = $false; error = "Unknown direction" }
                }
                continue
            }

            if ($Path -eq "/api/media") {
                $act = if ($Payload -and $Payload.action) { $Payload.action.ToString().ToLower() } else { "playpause" }
                if ($act -eq "playpause" -or $act -eq "pause" -or $act -eq "resume") {
                    Send-MediaKey ([char]179)
                } elseif ($act -eq "stop") {
                    Send-MediaKey ([char]178)
                } elseif ($act -eq "next") {
                    Send-MediaKey ([char]176)
                } elseif ($act -eq "prev") {
                    Send-MediaKey ([char]177)
                }
                Send-Json $Response 200 @{ ok = $true; action = $act }
                continue
            }

            Send-Json $Response 404 @{ ok = $false; error = "Endpoint not found" }
            continue
        }

        # Static PWA File Serving (with path traversal guard)
        $RelPath = if ($Path -eq "/") { "index.html" } else { $Path.TrimStart("/").Replace("/", "\") }
        $FullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $RelPath))

        if (-not $FullPath.StartsWith($RootDir.Path, [System.StringComparison]::OrdinalIgnoreCase)) {
            $Response.StatusCode = 403
            $Response.Close()
            continue
        }

        if (Test-Path $FullPath -PathType Leaf) {
            $Ext = [System.IO.Path]::GetExtension($FullPath).ToLower()
            $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
            $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
            $Response.StatusCode = 200
            $Response.ContentType = $ContentType
            $Response.ContentLength64 = $Bytes.Length
            $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
            $Response.OutputStream.Close()
        } else {
            $Response.StatusCode = 404
            $Response.Close()
        }
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
