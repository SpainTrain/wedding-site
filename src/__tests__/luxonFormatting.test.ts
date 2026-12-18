/**
 * Luxon formatting characterization. Locale and zone are pinned so results
 * are deterministic on any machine. Only pure/hook-wrapped logic is covered;
 * see PR description for what is untestable.
 */
import { DateTime, Duration, Interval, Settings } from 'luxon'

import { useEventTimeInfo } from '../components/events/useEventTimeInfo'
import { DayDivider } from '../components/events/DayDivider'

jest.mock('react', () => ({
  ...jest.requireActual<typeof import('react')>('react'),
  useMemo: (fn: () => unknown) => fn(),
}))
const rollbarError = jest.fn()
jest.mock('@rollbar/react', () => ({
  useRollbar: () => ({ error: rollbarError }),
}))

const original = {
  zone: Settings.defaultZone,
  locale: Settings.defaultLocale,
}
// Set at module load so DateTimes built below are in the pinned zone/locale.
Settings.defaultZone = 'UTC'
Settings.defaultLocale = 'en-US'
afterAll(() => {
  Settings.defaultZone = original.zone
  Settings.defaultLocale = original.locale
})
beforeEach(() => rollbarError.mockClear())

// 2022-09-10 20:00Z = 4:00 PM EDT
const start = DateTime.fromISO('2022-09-10T20:00:00Z')
const end = DateTime.fromISO('2022-09-10T22:30:00Z')

describe('useEventTimeInfo', () => {
  it('formats start time in America/New_York with short zone name', () => {
    expect(useEventTimeInfo(start, end).startTimeFormatted).toBe(
      'Sep 10, 2022, 4:00 PM EDT'
    )
  })

  it('formats winter times as EST', () => {
    const s = DateTime.fromISO('2023-01-15T17:05:00Z')
    expect(useEventTimeInfo(s, s.plus({ hours: 1 })).startTimeFormatted).toBe(
      'Jan 15, 2023, 12:05 PM EST'
    )
  })

  it('renders duration for humans', () => {
    expect(useEventTimeInfo(start, end).durationForHumans).toBe(
      '2 hours, 30 minutes'
    )
  })

  it('singular units', () => {
    expect(
      useEventTimeInfo(start, start.plus({ hours: 1, minutes: 1 }))
        .durationForHumans
    ).toBe('1 hour, 1 minute')
  })

  it('normalizes minutes over an hour', () => {
    expect(
      useEventTimeInfo(start, start.plus({ minutes: 90 })).durationForHumans
    ).toBe('1 hour, 30 minutes')
  })

  it('returns FORMAT_ERROR and reports to rollbar when formatting throws', () => {
    const bad = {
      setZone: () => {
        throw new Error('nope')
      },
    } as unknown as DateTime
    // Interval.fromDateTimes tolerates the stub only for start; use a real end.
    jest
      .spyOn(Interval, 'fromDateTimes')
      .mockReturnValueOnce(Interval.fromDateTimes(start, end))
    expect(useEventTimeInfo(bad, end).startTimeFormatted).toBe('FORMAT_ERROR')
    expect(rollbarError).toHaveBeenCalledTimes(1)
  })
})

describe('DayDivider', () => {
  const text = (date: string) => {
    // DayDivider is a pure function component: Divider > Typography > string
    const divider = DayDivider({ date }) as unknown as {
      props: { children: { props: { children: string } } }
    }
    return divider.props.children.props.children
  }

  it('renders medium date with weekday in New York zone', () => {
    expect(text('2022-09-10T12:00:00Z')).toBe('Sat, Sep 10, 2022')
  })

  it('shifts to previous day when NY is behind UTC', () => {
    expect(text('2022-09-11T02:00:00Z')).toBe('Sat, Sep 10, 2022')
  })
})

describe('other luxon behaviors the app relies on', () => {
  it('EventActions: toISO of a UTC DateTime', () => {
    expect(start.toISO()).toBe('2022-09-10T20:00:00.000Z')
  })

  it('ItineraryTab/EventsTab: fromJSDate + toISODate/toISO grouping keys', () => {
    const dt = DateTime.fromJSDate(new Date('2022-09-10T20:00:00Z'))
    expect(dt.toISODate()).toBe('2022-09-10')
    expect(dt.toISO()).toBe('2022-09-10T20:00:00.000Z')
  })

  it('BookLodgingCard/EventFormDialog: fromISO(date).toJSDate in default zone', () => {
    expect(DateTime.fromISO('2022-09-09').toJSDate().toISOString()).toBe(
      '2022-09-09T00:00:00.000Z'
    )
  })

  it('EventsTab: toJSDate roundtrip', () => {
    expect(start.toJSDate().getTime()).toBe(Date.parse('2022-09-10T20:00:00Z'))
  })

  it('Duration toHuman default', () => {
    expect(Duration.fromObject({ hours: 2, minutes: 5 }).toHuman()).toBe(
      '2 hours, 5 minutes'
    )
  })
})
