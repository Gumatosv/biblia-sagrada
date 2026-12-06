# Render the book symbol used by the UI. No external image tools required.
Add-Type -AssemblyName System.Drawing
$iconRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\public'))
$canvas = New-Object System.Drawing.Bitmap 1024,1024
$graphics = [System.Drawing.Graphics]::FromImage($canvas)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#0b1423'))
$graphics.ScaleTransform(2,2)
$pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml('#d6b576')),15
$pen.StartCap = $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$book = New-Object System.Drawing.Drawing2D.GraphicsPath
$book.AddBezier(256,170,214,143,165,134,108,145)
$book.AddLine(108,145,108,348)
$book.AddBezier(108,348,165,337,214,346,256,373)
$book.AddBezier(256,373,298,346,347,337,404,348)
$book.AddLine(404,348,404,145)
$book.AddBezier(404,145,347,134,298,143,256,170)
$graphics.DrawPath($pen,$book)
$graphics.DrawLine($pen,256,170,256,373)
foreach ($row in @(190,241)) {
  $lines = New-Object System.Drawing.Drawing2D.GraphicsPath
  $lines.AddBezier(142,$row,171,($row-3),196,($row+1),220,($row+12))
  $lines.StartFigure()
  $lines.AddBezier(292,($row+12),316,($row+1),341,($row-3),370,$row)
  $graphics.DrawPath($pen,$lines)
  $lines.Dispose()
}
foreach ($icon in @(@('icon-192.png',192),@('icon-512.png',512),@('icon-maskable.png',512),@('apple-touch-icon.png',180))) {
  $image = New-Object System.Drawing.Bitmap ([int]$icon[1]),([int]$icon[1])
  $resized = [System.Drawing.Graphics]::FromImage($image)
  $resized.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $resized.DrawImage($canvas,0,0,[int]$icon[1],[int]$icon[1])
  $image.Save((Join-Path $iconRoot $icon[0]),[System.Drawing.Imaging.ImageFormat]::Png)
  $resized.Dispose()
  $image.Dispose()
}
$book.Dispose()
$pen.Dispose()
$graphics.Dispose()
$canvas.Dispose()
Write-Output 'Icones PWA criados: 192, 512, maskable e Apple 180.'
