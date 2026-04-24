# PowerShell Launch Script for PokeMMO via PacketMon
# --------------------------------------------------

$PokeMMOExe = "C:\Users\james\AppData\Local\Programs\PokeMMO\PokeMMO.exe"
$AgentJar = "C:\Projects\NerdPPE\NerdPPE\agent\build\libs\agent.jar"

if (-not (Test-Path $PokeMMOExe)) {
    Write-Host "Error: PokeMMO.exe not found at $PokeMMOExe" -ForegroundColor Red
    Write-Host "Please edit this script and set the full path to your PokeMMO.exe"
    exit
}

$InstallDir = Split-Path $PokeMMOExe -Parent
if ($InstallDir -eq "") { $InstallDir = "." }

# Try to find bundled Java, otherwise fallback to system 'java'
$JavaExe = Join-Path $InstallDir "jre\bin\java.exe"
if (-not (Test-Path $JavaExe)) {
    $JavaExe = "java"
    Write-Host "Using system Java..." -ForegroundColor Yellow
} else {
    Write-Host "Using bundled PokeMMO Java..." -ForegroundColor Green
}

# Construct the launch command
# We use -cp PokeMMO.exe to load the game resources and com.pokeemu.client.Client as the main class
$Args = @(
    "-javaagent:$AgentJar",
    "-Dppe.dns.region=GLOBAL",
    "-Xms128M",
    "-Xmx512M",
    "-Dfile.encoding=UTF-8",
    "-cp", "$PokeMMOExe",
    "com.pokeemu.client.Client"
)

Write-Host "Launching PokeMMO with PacketMon Agent..." -ForegroundColor Cyan
Start-Process -FilePath $JavaExe -ArgumentList $Args -WorkingDirectory $InstallDir
