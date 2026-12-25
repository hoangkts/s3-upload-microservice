# OCR Service - Windows CPU Deployment

Service OCR chạy FastAPI trên `127.0.0.1:8001`, reverse proxy qua Caddy tại
`https://ocr.example.com`. Bản production hiện dùng PaddleOCR CPU để lấy khung
chữ và VietOCR CPU để nhận diện tiếng Việt.

## Dependency chính

- `paddlepaddle==3.2.2` và `paddleocr==3.5.0`.
- `vietocr==0.3.13`.
- `torch==2.2.2+cpu` và `torchvision==0.17.2+cpu`.
- `Pillow==10.2.0` vì VietOCR 0.3.13 pin đúng bản này.
- `setuptools==80.9.0` để giữ `pkg_resources` cho một số dependency của VietOCR.

Ghi chú: đã thử `paddlepaddle==3.3.1` theo bản mới nhất nhưng CPU inference trên
Windows gặp lỗi upstream oneDNN/PIR `ConvertPirAttribute2RuntimeAttribute`.
Vì production cần chạy ổn định CPU, runtime PaddlePaddle đang pin ở `3.2.2`
trong khi vẫn giữ PaddleOCR và VietOCR ở bản mới.

## Cài thủ công

```powershell
C:\apps\python310\python.exe -m venv C:\apps\ocr-service\venv
C:\apps\ocr-service\venv\Scripts\python.exe -m pip install -r C:\apps\ocr-service\requirements.txt
C:\apps\ocr-service\venv\Scripts\python.exe C:\apps\ocr-service\main.py
```

## Windows service bằng NSSM

```powershell
nssm install ocr-service "C:\apps\ocr-service\venv\Scripts\python.exe" "C:\apps\ocr-service\main.py"
nssm set ocr-service AppDirectory "C:\apps\ocr-service"
nssm set ocr-service AppStdout "C:\apps\logs\ocr-service.out.log"
nssm set ocr-service AppStderr "C:\apps\logs\ocr-service.err.log"
nssm set ocr-service AppRotateFiles 1
nssm set ocr-service AppRotateSeconds 86400
nssm set ocr-service AppEnvironmentExtra "FLAGS_use_onednn=0" "FLAGS_use_mkldnn=0" "PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True"
nssm set ocr-service Start SERVICE_AUTO_START
nssm start ocr-service
```

## Smoke test

```powershell
Invoke-WebRequest http://127.0.0.1:8001/health
Invoke-WebRequest https://ocr.example.com/health
```
