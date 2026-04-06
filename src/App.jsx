import { useState, useRef, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'picture-editor-presets'

function loadPresetsFromStorage() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? []
  } catch {
    return []
  }
}

function savePresetsToStorage(presets) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets))
}

function SliderControl({ label, value, onChange, min = 0, max = 200, defaultValue = 100 }) {
  const percentage = ((value - min) / (max - min)) * 100

  return (
    <div className="mb-6">
      <div className="flex justify-between items-center mb-2">
        <span className="text-xs font-medium text-zinc-300 tracking-wide uppercase">{label}</span>
        <span className="text-sm text-zinc-400 font-mono w-10 text-right">
          {value - defaultValue > 0 ? '+' : ''}{value - defaultValue}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 appearance-none rounded-full outline-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-4
          [&::-webkit-slider-thumb]:h-4
          [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-white
          [&::-webkit-slider-thumb]:shadow-md
          [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:hover:scale-110
          [&::-webkit-slider-thumb]:transition-transform"
        style={{
          background: `linear-gradient(to right, #a1a1aa ${percentage}%, #3f3f46 ${percentage}%)`
        }}
      />
    </div>
  )
}

export default function App() {
  const [imageSrc, setImageSrc]     = useState(null)
  const [brightness, setBrightness] = useState(100)
  const [saturation, setSaturation] = useState(100)
  const [contrast, setContrast]     = useState(100)

  const [presets, setPresets]           = useState(loadPresetsFromStorage)
  const [presetName, setPresetName]     = useState('')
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

    const imgRatio       = img.naturalWidth / img.naturalHeight
    const containerRatio = cw / ch
    let drawW, drawH
    if (imgRatio > containerRatio) {
      drawW = cw
      drawH = cw / imgRatio
    } else {
      drawH = ch
      drawW = ch * imgRatio
    }

    canvas.width  = drawW
    canvas.height = drawH
    ctx.filter = `brightness(${brightness}%) saturate(${saturation}%) contrast(${contrast}%)`
    ctx.clearRect(0, 0, drawW, drawH)
    ctx.drawImage(img, 0, 0, drawW, drawH)
  }, [brightness, saturation, contrast])

  useEffect(() => {
    if (!imageSrc) return
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(drawCanvas)
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }
  }, [brightness, saturation, contrast, drawCanvas, imageSrc])

  useEffect(() => {
    if (!imageSrc) return
    const img = new Image()
    img.onload = () => { imgRef.current = img; drawCanvas() }
    img.src = imageSrc
  }, [imageSrc])

  // ── 파일 처리 ────────────────────────────────────────────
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
    setBrightness(100)
    setSaturation(100)
    setContrast(100)
    setActivePreset(null)
  }

  // ── 사진 다운로드 ────────────────────────────────────────
  const handleDownload = () => {
    const canvas = canvasRef.current
    if (!canvas) return

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const filename  = `edited_photo_${timestamp}.jpg`

    // quality 0.95 = 고화질 JPEG
    const dataUrl = canvas.toDataURL('image/jpeg', 0.95)
    const link    = document.createElement('a')
    link.href     = dataUrl
    link.download = filename
    link.click()
  }

  // ── 프리셋 저장 ──────────────────────────────────────────
  const handleSavePreset = () => {
    const name = presetName.trim()
    if (!name) return

    const newPreset = { id: Date.now(), name, brightness, saturation, contrast }
    const updated   = [...presets.filter((p) => p.name !== name), newPreset]

    setPresets(updated)
    savePresetsToStorage(updated)
    setPresetName('')
    setActivePreset(newPreset.id)
  }

  // ── 프리셋 불러오기 ──────────────────────────────────────
  const handleLoadPreset = (preset) => {
    setBrightness(preset.brightness)
    setSaturation(preset.saturation)
    setContrast(preset.contrast)
    setActivePreset(preset.id)
  }

  // ── 프리셋 삭제 ──────────────────────────────────────────
  const handleDeletePreset = (id) => {
    const updated = presets.filter((p) => p.id !== id)
    setPresets(updated)
    savePresetsToStorage(updated)
    if (activePreset === id) setActivePreset(null)
  }

  return (
    <div className="flex h-screen bg-zinc-950 text-white overflow-hidden">

      {/* ── 왼쪽 미리보기 영역 (70%) ── */}
      <div className="flex-[7] flex flex-col bg-zinc-900">

        <div className="flex items-center justify-between px-6 py-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-zinc-600" />
            <span className="text-sm font-semibold text-zinc-300 tracking-wider">PREVIEW</span>
          </div>
          <div className="flex items-center gap-3">
            {imageSrc && (
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3.5 py-1.5 bg-white hover:bg-zinc-100 rounded-md text-zinc-900 text-xs font-semibold transition-all duration-200 shadow-sm"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                    d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                </svg>
                사진 저장하기
              </button>
            )}
            {imageSrc && (
              <button onClick={handleClose} className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">
                닫기
              </button>
            )}
          </div>
        </div>

        <div ref={containerRef} className="flex-1 flex items-center justify-center p-8 overflow-hidden">
          {imageSrc ? (
            <canvas ref={canvasRef} className="max-w-full max-h-full rounded-sm shadow-2xl block" />
          ) : (
            <div className="flex flex-col items-center gap-6 select-none">
              <div className="w-24 h-24 rounded-2xl bg-zinc-800 flex items-center justify-center">
                <svg className="w-10 h-10 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                    d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3 21h18M3 3h18" />
                </svg>
              </div>
              <p className="text-zinc-500 text-sm">사진을 업로드해 보정을 시작하세요</p>
            </div>
          )}
        </div>

        <div className="flex justify-center pb-6">
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
          <button
            onClick={() => fileInputRef.current.click()}
            className="flex items-center gap-2 px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 hover:border-zinc-500 rounded-lg text-sm text-zinc-300 hover:text-white transition-all duration-200"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            사진 업로드
          </button>
        </div>
      </div>

      {/* ── 오른쪽 컨트롤 패널 (30%) ── */}
      <div className="flex-[3] flex flex-col bg-zinc-950 border-l border-zinc-800">

        <div className="flex items-center px-6 py-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-zinc-600" />
            <span className="text-sm font-semibold text-zinc-300 tracking-wider">DEVELOP</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">

          {/* ─ 슬라이더 ─ */}
          <div>
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-xs font-semibold text-zinc-500 tracking-widest uppercase">Light</h3>
              <button onClick={handleReset} className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
                초기화
              </button>
            </div>
            <SliderControl label="Brightness" value={brightness} onChange={setBrightness} />
            <SliderControl label="Saturation" value={saturation} onChange={setSaturation} />
            <SliderControl label="Contrast"   value={contrast}   onChange={setContrast}   />
          </div>

          {/* ─ 현재 값 요약 ─ */}
          <div className="p-4 bg-zinc-900 rounded-lg border border-zinc-800">
            <p className="text-xs text-zinc-500 mb-3 tracking-wider uppercase">Current Values</p>
            <div className="space-y-1.5">
              {[
                { label: 'Brightness', value: brightness },
                { label: 'Saturation', value: saturation },
                { label: 'Contrast',   value: contrast   },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between items-center">
                  <span className="text-xs text-zinc-500">{label}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-16 h-1 bg-zinc-800 rounded-full overflow-hidden">
                      <div className="h-full bg-zinc-400 rounded-full transition-all duration-150" style={{ width: `${value / 2}%` }} />
                    </div>
                    <span className="text-xs text-zinc-400 font-mono w-8 text-right">{value}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ─ 프리셋 저장 ─ */}
          <div>
            <h3 className="text-xs font-semibold text-zinc-500 tracking-widest uppercase mb-3">Presets</h3>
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
                className="px-3 py-2 bg-zinc-700 hover:bg-zinc-600 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg text-sm text-zinc-300 hover:text-white transition-all duration-200 whitespace-nowrap"
              >
                저장
              </button>
            </div>
          </div>

          {/* ─ 프리셋 목록 ─ */}
          {presets.length > 0 && (
            <div className="space-y-2">
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className={`group flex items-center justify-between px-3 py-2.5 rounded-lg border transition-all duration-150 cursor-pointer
                    ${activePreset === preset.id
                      ? 'bg-zinc-700 border-zinc-500 text-white'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:border-zinc-600 hover:text-zinc-200'
                    }`}
                  onClick={() => handleLoadPreset(preset)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {activePreset === preset.id && (
                      <div className="w-1.5 h-1.5 rounded-full bg-zinc-300 shrink-0" />
                    )}
                    <span className="text-sm font-medium truncate">{preset.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="text-xs text-zinc-600 hidden group-hover:block font-mono">
                      {preset.brightness}·{preset.saturation}·{preset.contrast}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeletePreset(preset.id) }}
                      className="text-zinc-700 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                      title="삭제"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {presets.length === 0 && (
            <p className="text-xs text-zinc-700 text-center py-2">저장된 프리셋이 없습니다</p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-zinc-800">
          <p className="text-xs text-zinc-600 text-center">Picture Editor · v1.0</p>
        </div>
      </div>
    </div>
  )
}
