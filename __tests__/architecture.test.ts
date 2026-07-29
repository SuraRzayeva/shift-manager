import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'

const SRC = join(__dirname, '..', 'src')

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) return filesUnder(path)
    return /\.tsx?$/.test(path) ? [path] : []
  })
}

function relative(path: string): string {
  return path.slice(SRC.length + 1)
}

/**
 * These two rules come from CLAUDE.md, are trivial to break by accident, and are invisible
 * to `tsc` — a layering violation and a hardcoded colour both compile perfectly.
 *
 * This is not a component test (§12 rules those out); it asserts the architecture, which
 * is why it reads files rather than rendering anything.
 */
describe('the file scan itself', () => {
  it('actually finds the source it claims to check', () => {
    // Without this, a broken walk would make every rule below pass on an empty list.
    expect(filesUnder(join(SRC, 'ui')).length).toBeGreaterThanOrEqual(7)
    expect(filesUnder(join(SRC, 'domain')).length).toBeGreaterThanOrEqual(6)
  })
})

describe('src/ui is presentation only', () => {
  it('never imports from domain, data or ai', () => {
    const offenders = filesUnder(join(SRC, 'ui'))
      .filter((path) => /from\s+'\.\.\/(domain|data|ai)/.test(readFileSync(path, 'utf8')))
      .map(relative)

    expect(offenders).toEqual([])
  })
})

describe('colour comes only from tokens.ts', () => {
  it('no hex literal appears in a component or a screen', () => {
    const candidates = [...filesUnder(join(SRC, 'ui')), ...filesUnder(join(SRC, 'screens'))]
    const offenders = candidates
      .filter((path) => !path.endsWith(join('ui', 'tokens.ts')))
      .filter((path) => /#[0-9a-fA-F]{3,8}\b/.test(readFileSync(path, 'utf8')))
      .map(relative)

    expect(offenders).toEqual([])
  })
})

describe('src/domain stays pure', () => {
  it('touches no clock, no storage and no network', () => {
    const offenders = filesUnder(join(SRC, 'domain'))
      .filter((path) => {
        const source = readFileSync(path, 'utf8')
        return (
          /\bnew Date\b|\bDate\.now\b/.test(source) ||
          /async-storage|\bfetch\s*\(/.test(source) ||
          /from\s+'\.\.\/(data|ai|ui)/.test(source)
        )
      })
      .map(relative)

    expect(offenders).toEqual([])
  })
})
