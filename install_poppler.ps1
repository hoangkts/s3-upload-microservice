$popplerUrl = "https://github.com/oschwartz10612/poppler-windows/releases/download/v24.02.0-0/Release-24.02.0-0.zip"
$zipPath = "C:\apps\poppler.zip"
$extractPath = "C:\apps\poppler_ext"
$finalPath = "C:\apps\poppler\bin"

Write-Host "Downloading Poppler..."
Invoke-WebRequest -Uri $popplerUrl -OutFile $zipPath

Write-Host "Extracting Poppler..."
If (Test-Path $extractPath) { Remove-Item -Path $extractPath -Recurse -Force }
Expand-Archive -Path $zipPath -DestinationPath $extractPath -Force

Write-Host "Moving Poppler to final destination..."
If (!(Test-Path "C:\apps\poppler")) { New-Item -ItemType Directory -Path "C:\apps\poppler" | Out-Null }
If (Test-Path $finalPath) { Remove-Item -Path $finalPath -Recurse -Force }
Move-Item -Path "$extractPath\poppler-24.02.0\Library\bin" -Destination $finalPath -Force

Write-Host "Updating PATH environment variable..."
$oldPath = [Environment]::GetEnvironmentVariable("PATH", "Machine")
if ($oldPath -notlike "*C:\apps\poppler\bin*") {
    $newPath = $oldPath + ";C:\apps\poppler\bin"
    [Environment]::SetEnvironmentVariable("PATH", $newPath, "Machine")
    Write-Host "Added Poppler to PATH."
} else {
    Write-Host "Poppler is already in PATH."
}

Write-Host "Poppler installation complete!"
