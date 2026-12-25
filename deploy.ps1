Get-Service | Where-Object { $_.Name -like '*upload*' -or $_.Name -like '*token*' -or $_.Name -like '*trash*' } | Stop-Service -Force -ErrorAction SilentlyContinue
Stop-Process -Name "node" -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Set-Location C:\apps\upload-service
npx prisma generate
npx prisma db push --accept-data-loss
Get-Service | Where-Object { $_.Name -like '*upload*' -or $_.Name -like '*token*' -or $_.Name -like '*trash*' } | Start-Service -ErrorAction SilentlyContinue
