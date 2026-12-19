import { useRef, useEffect, useState, useCallback } from 'react'
import { Eraser, Upload } from 'lucide-react'
import { cleanupSignaturePhoto } from '../../core/image/signatureCleanup'

interface SignaturePadProps {
  value?: string
  onChange: (dataUrl: string) => void
  width?: number
  height?: number
}

export function SignaturePad({ value, onChange, width = 600, height = 200 }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const lastPoint = useRef<{ x: number; y: number } | null>(null)
  const [hasInk, setHasInk] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.strokeStyle = '#1a1a2e'
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (value) {
      const img = new Image()
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        setHasInk(true)
      }
      img.src = value
    }
  }, [])

  const getPoint = useCallback((e: React.PointerEvent | PointerEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }, [])

  const startDrawing = useCallback((e: React.PointerEvent) => {
    e.preventDefault()
    drawing.current = true
    const point = getPoint(e)
    lastPoint.current = point
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
  }, [getPoint])

  const draw = useCallback((e: React.PointerEvent) => {
    if (!drawing.current || !lastPoint.current) return
    e.preventDefault()
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const point = getPoint(e)
    ctx.beginPath()
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y)
    ctx.lineTo(point.x, point.y)
    ctx.stroke()
    lastPoint.current = point
    setHasInk(true)
  }, [getPoint])

  const stopDrawing = useCallback(() => {
    if (!drawing.current) return
    drawing.current = false
    lastPoint.current = null
    const canvas = canvasRef.current
    if (canvas && hasInk) {
      onChange(canvas.toDataURL('image/png'))
    }
  }, [hasInk, onChange])

  const clear = useCallback(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    setHasInk(false)
    onChange('')
  }, [onChange])

  const handleUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const reader = new FileReader()
      reader.onload = async () => {
        const result = await cleanupSignaturePhoto(reader.result as string)
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d')
        if (canvas && ctx) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
          const img = new Image()
          img.onload = () => {
            const scale = Math.min(canvas.width / img.width, canvas.height / img.height) * 0.9
            const w = img.width * scale
            const h = img.height * scale
            ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
            setHasInk(true)
            onChange(canvas.toDataURL('image/png'))
          }
          img.src = result.dataUrl
        }
      }
      reader.readAsDataURL(file)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }, [onChange])

  return (
    <div className="space-y-3">
      <div className="relative rounded-xl overflow-hidden border-2 border-dashed border-paper/20 bg-white">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className="w-full touch-none cursor-crosshair"
          style={{ maxHeight: 200 }}
          onPointerDown={startDrawing}
          onPointerMove={draw}
          onPointerUp={stopDrawing}
          onPointerLeave={stopDrawing}
        />
        {!hasInk && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-gray-400 text-sm">Disegna la firma qui</span>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button
          onClick={clear}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-paper/10 text-paper text-sm font-medium min-h-[44px]"
        >
          <Eraser size={16} /> Cancella
        </button>
        <label className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-paper/10 text-paper text-sm font-medium min-h-[44px] cursor-pointer">
          <Upload size={16} />
          {uploading ? 'Elaborazione…' : 'Foto firma'}
          <input type="file" accept="image/*" capture="environment" onChange={handleUpload} className="hidden" />
        </label>
      </div>
    </div>
  )
}
