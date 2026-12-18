import { memo, useEffect, useState } from 'react'
import { SKY_NAME } from '../sky.js'
import { useListeners } from '../useListeners.js'
import { HorizonSunIcon, ShareIcon, SkyIcon, SteeringIcon, SunIcon, TruckIcon } from './Icons.jsx'

const twoDigits = (n) => String(n).padStart(2, '0')
const indianNumber = new Intl.NumberFormat('en-IN')

/** The time, with the seconds ticking in small type. */
function Clock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let timer
    const tick = () => {
      setNow(new Date())
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    }
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    return () => clearTimeout(timer)
  }, [])

  const hours = now.getHours()
  return (
    <time className="tb-clock" dateTime={now.toISOString()}>
      {hours % 12 || 12}:{twoDigits(now.getMinutes())}
      <sup aria-hidden="true">{twoDigits(now.getSeconds())}</sup>
      <span className="tb-ampm">{hours < 12 ? 'am' : 'pm'}</span>
    </time>
  )
}

function Listeners() {
  const count = indianNumber.format(useListeners())
  return (
    <p className="tb-live">
      <span className="tb-dot" aria-hidden="true" />
      <span className="tb-count">{count}</span>
      <span className="tb-live-label">sun rahe hain</span>
    </p>
  )
}

const SKY_ICON = { subah: HorizonSunIcon, din: SunIcon, shaam: HorizonSunIcon, raat: SkyIcon }

function TopBar({ view, onChangeView, sky, skyAuto, onNextSky, onShare }) {
  const SkyGlyph = SKY_ICON[sky] ?? SunIcon
  const skyName = SKY_NAME[sky]

  return (
    <div className={`topbar topbar-${view}`}>
      <div className="tb-left">
        <Clock />
        <Listeners />
      </div>

      <nav className="tb-right" aria-label="Radio ke options">
        {view === 'video' && (
          <button
            type="button"
            className="tb-btn"
            onClick={onNextSky}
            aria-label={`Aasmaan: ${skyName}${skyAuto ? ', ghadi ke hisaab se' : ''}. Badalne ke liye dabao`}
          >
            <SkyGlyph />
            <span className="tb-label">
              {skyName}
              {skyAuto && <span className="tb-auto"> · auto</span>}
            </span>
          </button>
        )}
        <button
          type="button"
          className="tb-btn"
          onClick={() => onChangeView(view === 'video' ? 'cabin' : 'video')}
          aria-label={view === 'video' ? 'Truck ke andar baitho' : 'Truck ko bahar se dekho'}
        >
          {view === 'video' ? <SteeringIcon /> : <TruckIcon />}
          <span className="tb-label">{view === 'video' ? 'Andar' : 'Bahar'}</span>
        </button>
        <button type="button" className="tb-btn" onClick={onShare} aria-label="Dosto ko bhejo">
          <ShareIcon />
          <span className="tb-label">Share</span>
        </button>
      </nav>
    </div>
  )
}

export default memo(TopBar)
