import { useState, useRef, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'picture-editor-presets'

const DEFAULT_PRESETS = [
  {
    id: 'default-warm',
    name: '따뜻하게',
    brightness: 108, saturation: 125, contrast: 105, hue: -15, sepia: 10,
    isDefault: true,
  },
  {
    id: 'default-cool',
    name: '차갑게',
    brightness: 95, saturation: 82, contrast: 110, hue: 22, sepia: 0,
    isDefault: true,
  },
  {
    id: 'default-sepia',
    name: '세피아',
    brightness: 105, saturation: 25, contrast: 108, hue: 0, sepia: 80,
    isDefault: true,
  },
]

function loadUserPresets() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [] }
  catch { return [] }
}

function saveUserPresets(presets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets))
}

function SliderControl({ label, value, onChange, min = 0, max = 200, defaultValue = 100 }) {
  const pct  = ((value - min) / (max - min)) * 100
  const diff = value - defaultValue

  return (
    <div className="mb-5">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-zinc-300 tracking-widest uppercase">{label}</span>
        <span className="text-xs text-zinc-500 font-mono w-10 text-right">
          {diff > 0 ? '+' : ''}{diff}
        </span>
      </div>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 appearance-none rounded-full outline-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-4
          [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-md
          [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:transition-transform
          [&::-webkit-slider-thumb]:hover:scale-110 [&::-webkit-slider-thumb]:active:scale-125"
        style={{ background: `linear-gradient(to right, #a1a1aa ${pct}%, #3f3f46 ${pct}%)` }}
      />
    </div>
  )
}

export default function App() {
  const [imageSrc,   setImageSrc]   = useState(null)
  const [brightness, setBrightness] = useState(100)
  const [saturation, setSaturation] = useState(100)
  const [contrast,   setContrast]   = useState(100)
  const [hue,        setHue]        = useState(0)    // -100 ~ 100 degrees
  const [sepia,      setSepia]      = useState(0)    // 0 ~ 100 %

  const [userPresets,  setUserPresets]  = useState(loadUserPresets)
  const [presetName,   setPresetName]   = useState('')
  const [activePreset, setActivePreset] = useState(null)

  const canvasRef    = useRef(null)
  const containerRef = useRef(null)
  const imgRef       = useRef(null)
  const rafRef       = useRef(null)
  const fileInputRef = useRef(null)

  // ── Canvas 렌더 ──────────────────────────────────────────
  const drawCanvas = useCallback(() => {
    const canvas    = canvasRef.current
    const img       = imgRef.current
    const container = containerRef.current
    if (!canvas || !img || !container) return

    const ctx = canvas.getContext('2d')
    const { clientWidth: cw, clientHeight: ch } = container
    const imgRatio = img.naturalWidth / img.naturalHeight
    const cRatio   = cw / ch
    let drawW, drawH
    if (imgRatio > cRatio) { drawW = cw; drawH = cw / imgRatio }
    else                   { drawH = ch; drawW = ch * imgRatio }

    canvas.width  = drawW
    canvas.height = drawH
    ctx.filter = `brightness(${brightness}%) saturate(${saturation}%) contrast(${contrast}%) hue-rotate(${hue}deg) sepia(${sepia}%)`
    ctx.clearRect(0, 0, drawW, drawH)
    ctx.drawImage(img, 0, 0, drawW, drawH)
  }, [brightness, saturation, contrast, hue, sepia])

  useEffect(() => {
    if (!imageSrc) return
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(drawCanvas)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [brightness, saturation, contrast, hue, sepia, drawCanvas, imageSrc])

  useEffect(() => {
    if (!imageSrc) return
    const img = new Image()
    img.onload = () => { imgRef.current = img; drawCanvas() }
    img.src = imageSrc
  }, [imageSrc])

  // ── 핸들러 ───────────────────────────────────────────────
  const applyPreset = (preset) => {
    setBrightness(preset.brightness)
    setSaturation(preset.saturation)
    setContrast(preset.contrast)
    setHue(preset.hue   ?? 0)
    setSepia(preset.sepia ?? 0)
    setActivePreset(preset.id)
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file && file.type.startsWith('image/')) {
      if (imageSrc) URL.revokeObjectURL(imageSrc)
      setImageSrc(URL.createObjectURL(file))
    }
  }

  const handleClose = () => {
    if (imageSrc) URL.revokeObjectURL(imageSrc)
    setImageSrc(null)
    imgRef.current = null
  }

  const handleReset = () => {
    setBrightness(100); setSaturation(100); setContrast(100)
    setHue(0); setSepia(0); setActivePreset(null)
  }

  const handleSavePreset = () => {
    const name = presetName.trim()
    if (!name) return
    const preset = { id: Date.now(), name, brightness, saturation, contrast, hue, sepia }
    const updated = [...userPresets.filter((p) => p.name !== name), preset]
    setUserPresets(updated)
    saveUserPresets(updated)
    setPresetName('')
    setActivePreset(preset.id)
  }

  const handleDeletePreset = (id) => {
    const updated = userPresets.filter((p) => p.id !== id)
    setUserPresets(updated)
    saveUserPresets(updated)
    if (activePreset === id) setActivePreset(null)
  }

  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ts   = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const link = document.createElement('a')
    link.href     = canvas.toDataURL('image/jpeg', 0.95)
    link.download = `edited_photo_${ts}.jpg`
    link.click()
  }

  // ─────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col md:flex-row h-[100dvh] bg-zinc-950 text-white overflow-hidden">

      {/* ── 미리보기 (모바일: 상단 55%, 데스크탑: 왼쪽 70%) ── */}
      <div className="flex flex-col h-[55dvh] md:h-auto md:flex-[7] bg-zinc-900">

        {/* 상단 바 */}
        <div className="flex items-center justify-between px-4 md:px-6 py-2.5 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-zinc-600" />
            <span className="text-xs md:text-sm font-semibold text-zinc-300 tracking-wider">PREVIEW</span>
          </div>
          <div className="flex items-center gap-2 md:gap-3">
            {imageSrc && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-zinc-100 active:bg-zinc-200 rounded-md text-zinc-900 text-xs font-bold transition-all shadow-sm"
              >
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                사진 저장
              </button>
            )}
            {imageSrc && (
              <button onClick={handleClose} className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors px-1">
                닫기
              </button>
            )}
          </div>
        </div>

        {/* Canvas / 빈 상태 */}
        <div
          ref={containerRef}
          className="flex-1 flex items-center justify-center p-4 md:p-8 overflow-hidden"
          onClick={!imageSrc ? () => fileInputRef.current.click() : undefined}
        >
          {imageSrc ? (
            <canvas ref={canvasRef} className="max-w-full max-h-full rounded shadow-2xl block" />
          ) : (
            <div className="flex flex-col items-center gap-3 cursor-pointer select-none">
              <div className="w-16 h-16 md:w-24 md:h-24 rounded-2xl bg-zinc-800 flex items-center justify-center">
                <svg className="w-7 h-7 md:w-10 md:h-10 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3 21h18M3 3h18" />
                </svg>
              </div>
              <p className="text-zinc-500 text-xs md:text-sm">탭하여 사진 업로드</p>
            </div>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
        </div>

        {/* 업로드 버튼 (이미지 없을 때) */}
        {!imageSrc && (
          <div className="flex justify-center pb-3 shrink-0">
            <button
              onClick={() => fileInputRef.current.click()}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-lg text-sm text-zinc-300 hover:text-white transition-all"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
              </svg>
              사진 업로드
            </button>
          </div>
        )}
      </div>

      {/* ── 컨트롤 패널 (모바일: 하단 45%, 데스크탑: 오른쪽 30%) ── */}
      <div className="flex flex-col flex-1 md:flex-[3] bg-zinc-950 border-t md:border-t-0 md:border-l border-zinc-800 overflow-hidden">

        <div className="flex items-center px-4 md:px-6 py-2.5 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-zinc-600" />
            <span className="text-xs md:text-sm font-semibold text-zinc-300 tracking-wider">DEVELOP</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 space-y-6">

          {/* ─ 프리셋 ─ */}
          <div>
            <h3 className="text-xs font-semibold text-zinc-500 tracking-widest uppercase mb-3">Presets</h3>

            {/* 기본 프리셋 3개: 가로 버튼 */}
            <div className="grid grid-cols-3 gap-2 mb-3">
              {DEFAULT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => applyPreset(preset)}
                  className={`py-2 px-1 rounded-lg text-xs font-semibold transition-all duration-150 border
                    ${activePreset === preset.id
                      ? 'bg-white text-zinc-900 border-white shadow-sm'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:bg-zinc-800 hover:text-zinc-200 hover:border-zinc-500 active:bg-zinc-700'
                    }`}
                >
                  {preset.name}
                </button>
              ))}
            </div>

            {/* 유저 저장 프리셋 */}
            {userPresets.length > 0 && (
              <div className="space-y-1.5">
                {userPresets.map((preset) => (
                  <div
                    key={preset.id}
                    onClick={() => applyPreset(preset)}
                    className={`group flex items-center justify-between px-3 py-2 rounded-lg border cursor-pointer transition-all duration-150
                      ${activePreset === preset.id
                        ? 'bg-zinc-700 border-zinc-500 text-white'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                      }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {activePreset === preset.id && <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 shrink-0" />}
                      <span className="text-sm truncate">{preset.name}</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeletePreset(preset.id) }}
                      className="text-zinc-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 shrink-0 p-0.5"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ─ 슬라이더 ─ */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-semibold text-zinc-500 tracking-widest uppercase">Light</h3>
              <button onClick={handleReset} className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
                초기화
              </button>
            </div>
            <SliderControl label="Brightness" value={brightness}   onChange={setBrightness} />
            <SliderControl label="Saturation" value={saturation}   onChange={setSaturation} />
            <SliderControl label="Contrast"   value={contrast}     onChange={setContrast}   />
            <SliderControl label="Hue"        value={hue + 100}    onChange={(v) => setHue(v - 100)} min={0} max={200} defaultValue={100} />
            <SliderControl label="Sepia"      value={sepia}        onChange={setSepia} min={0} max={100} defaultValue={0} />
          </div>

          {/* ─ 프리셋 저장 ─ */}
          <div>
            <h3 className="text-xs font-semibold text-zinc-500 tracking-widest uppercase mb-3">Save Preset</h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="프리셋 이름"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSavePreset()}
                className="flex-1 px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-sm text-zinc-200 placeholder-zinc-600 outline-none focus:border-zinc-500 transition-colors"
              />
              <button
                onClick={handleSavePreset}
                disabled={!presetName.trim()}
                className="px-3 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-sm text-zinc-300 hover:text-white transition-all"
              >
                저장
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 md:px-6 py-3 border-t border-zinc-800 shrink-0">
          <p className="text-xs text-zinc-700 text-center">Picture Editor · v1.0</p>
        </div>
      </div>
    </div>
  )
}
