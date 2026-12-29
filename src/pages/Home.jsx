import { useCallback, useEffect, useState } from 'react'

const ROUND_SECONDS = 15
const MAX_ROUNDS = 5
const OPTION_COUNT = 6

const random = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
const clamp = (n) => Math.min(255, Math.max(0, n))
const toColor = (rgb) => `rgb(${rgb.join(', ')})`

// Easy: any colour. Hard: wrong answers are close shades of the target.
function createRound(level) {
    const target = [random(0, 255), random(0, 255), random(0, 255)]
    const options = new Set([toColor(target)])
    while (options.size < OPTION_COUNT) {
        const rgb = level === 'hard'
            ? target.map((c) => clamp(c + random(-55, 55)))
            : [random(0, 255), random(0, 255), random(0, 255)]
        options.add(toColor(rgb))
    }
    return { target: toColor(target), options: [...options].sort(() => Math.random() - 0.5) }
}

function readBest() {
    try { return Number(localStorage.getItem('bestScore')) || 0 } catch { return 0 }
}

export default function Home() {
    const [level, setLevel] = useState('easy')
    const [game, setGame] = useState(() => ({ round: 1, score: 0, ...createRound('easy') }))
    const [guess, setGuess] = useState(null) // null = still guessing
    const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS)
    const [gameOver, setGameOver] = useState(false)
    const [best, setBest] = useState(readBest)

    const { round, score, target, options } = game
    const answered = guess !== null

    const restart = (newLevel = level) => {
        setLevel(newLevel)
        setGame({ round: 1, score: 0, ...createRound(newLevel) })
        setGuess(null)
        setTimeLeft(ROUND_SECONDS)
        setGameOver(false)
    }

    const answer = useCallback((color) => {
        if (answered || gameOver) return
        setGuess(color)
        if (color === target) {
            setGame((g) => ({ ...g, score: g.score + 1 }))
            if (score + 1 > best) {
                setBest(score + 1)
                try { localStorage.setItem('bestScore', score + 1) } catch { /* storage blocked */ }
            }
        }
    }, [answered, gameOver, target, score, best])

    // Countdown, measured against the clock so it stays accurate
    useEffect(() => {
        if (answered || gameOver) return
        const end = Date.now() + ROUND_SECONDS * 1000
        const id = setInterval(() => setTimeLeft(Math.max(0, (end - Date.now()) / 1000)), 100)
        return () => clearInterval(id)
    }, [round, answered, gameOver, options])

    useEffect(() => {
        if (timeLeft === 0) answer('timeout')
    }, [timeLeft, answer])

    // Show the result briefly, then move on
    useEffect(() => {
        if (!answered) return
        const id = setTimeout(() => {
            if (round === MAX_ROUNDS) return setGameOver(true)
            setGame((g) => ({ ...g, round: g.round + 1, ...createRound(level) }))
            setTimeLeft(ROUND_SECONDS)
            setGuess(null)
        }, 1200)
        return () => clearTimeout(id)
    }, [answered, round, level])

    // Number keys 1-6 pick a colour
    useEffect(() => {
        const onKey = (e) => {
            const color = options[Number(e.key) - 1]
            if (color) answer(color)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [options, answer])

    let status = 'Pick the matching colour'
    if (guess === target) status = '✓ Correct!'
    else if (guess === 'timeout') status = '⏱ Time’s up'
    else if (answered) status = '✗ Wrong'

    const stats = [['Round', `${round}/${MAX_ROUNDS}`], ['Score', score, 'score'], ['Best', best]]

    return (
        <main className="flex min-h-dvh items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl sm:p-8">
                <header className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="bg-gradient-to-r from-pink-400 via-amber-300 to-cyan-300 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent">
                        Color Game
                    </h1>
                    <div role="group" aria-label="Difficulty" className="flex rounded-full bg-black/30 p-1 text-sm">
                        {['easy', 'hard'].map((name) => (
                            <button key={name} onClick={() => restart(name)} aria-pressed={level === name}
                                className={`cursor-pointer rounded-full px-3 py-1 capitalize ${level === name ? 'bg-white font-semibold text-slate-900' : 'text-slate-300'}`}>
                                {name}
                            </button>
                        ))}
                    </div>
                </header>

                <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
                    {stats.map(([label, value, testid]) => (
                        <div key={label} className="rounded-xl bg-black/25 py-2">
                            <dt className="text-xs uppercase tracking-widest text-slate-400">{label}</dt>
                            <dd data-testid={testid} className="text-xl font-bold">{value}</dd>
                        </div>
                    ))}
                </dl>

                {gameOver ? (
                    <div className="py-10 text-center">
                        <p className="text-5xl" aria-hidden="true">{score === MAX_ROUNDS ? '🏆' : '🎨'}</p>
                        <h2 className="mt-4 text-2xl font-bold">Game over</h2>
                        <p className="mt-1 text-slate-300">You scored {score} out of {MAX_ROUNDS}.</p>
                        <button data-testid="newGameButton" onClick={() => restart()}
                            className="mt-6 cursor-pointer rounded-full bg-white px-8 py-3 font-semibold text-slate-900 hover:bg-slate-200">
                            Play again
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="mt-5 flex items-center gap-3">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/30">
                                <div className={`h-full rounded-full ${timeLeft < 5 ? 'bg-rose-400' : 'bg-emerald-400'}`}
                                    style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }} />
                            </div>
                            <span className="w-8 text-right text-sm tabular-nums text-slate-300">{Math.ceil(timeLeft)}s</span>
                        </div>

                        <div data-testid="colorBox" className="mt-4 h-36 rounded-2xl ring-1 ring-white/20 sm:h-44" style={{ backgroundColor: target }} />
                        <p data-testid="gameInstruction" className="mt-3 text-center text-sm text-slate-400">Which swatch matches the colour above?</p>
                        <p data-testid="gameStatus" role="status" className="mt-1 h-7 text-center text-lg font-semibold">{status}</p>

                        <div data-testid="colorOption" className="mt-3 grid grid-cols-3 gap-3">
                            {options.map((color, i) => (
                                <button key={color} onClick={() => answer(color)} disabled={answered}
                                    aria-label={`Colour option ${i + 1}`}
                                    style={{ backgroundColor: color }}
                                    className={`h-20 rounded-2xl ring-offset-2 ring-offset-slate-900 transition enabled:cursor-pointer enabled:hover:-translate-y-1 enabled:hover:ring-2 focus-visible:ring-2 focus-visible:outline-none
                                        ${answered && color === target ? 'scale-105 ring-4 ring-emerald-400' : ''}
                                        ${answered && color === guess && color !== target ? 'ring-4 ring-rose-500' : ''}
                                        ${answered && color !== target && color !== guess ? 'opacity-30' : ''}`} />
                            ))}
                        </div>
                    </>
                )}
            </div>
        </main>
    )
}