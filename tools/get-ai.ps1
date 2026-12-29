# Fetches the background remover (onnxruntime-web and the ISNet model) into app\vendor and checks every file. SPDX-License-Identifier: AGPL-3.0-only
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol = 'Tls12'
$dir = Join-Path (Split-Path $PSScriptRoot) 'app\vendor'; New-Item -ItemType Directory -Force $dir | Out-Null
$ort = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist'
$files = @(
  @('ort.wasm.min.mjs', "$ort/ort.wasm.min.mjs", 'c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234'),
  @('ort-wasm-simd-threaded.mjs', "$ort/ort-wasm-simd-threaded.mjs", '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3'),
  @('ort-wasm-simd-threaded.wasm', "$ort/ort-wasm-simd-threaded.wasm", '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d'),
  @('isnet.onnx', 'https://huggingface.co/onnx-community/ISNet-ONNX/resolve/3fe6e3db3e32c69aadde61fe388ddb1a0574440c/onnx/model_quantized.onnx', '9f5c5fa3ccc771612d5290a648f055f94a4fa4ce289c6b3df7258e7e10e87a42'))
foreach ($f in $files) {
  $to = Join-Path $dir $f[0]; if ((Test-Path $to) -and (Get-FileHash $to -Algorithm SHA256).Hash -eq $f[2]) { continue }
  Invoke-WebRequest $f[1] -OutFile "$to.part" -UseBasicParsing
  if ((Get-FileHash "$to.part" -Algorithm SHA256).Hash -ne $f[2]) { Remove-Item "$to.part"; throw "$($f[0]) does not match its checksum." }
  Move-Item "$to.part" $to -Force
}
'The background remover is ready.'
