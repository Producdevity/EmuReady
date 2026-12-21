import { describe, it, expect } from 'vitest'
import getErrorMessage, { DEFAULT_ERROR_MESSAGE } from '@/utils/getErrorMessage'

describe('Get Error Message', () => {
  it('should return the error message for an Error instance', () => {
    const error = new Error('Test error')
    expect(getErrorMessage(error)).toBe('Test error')
  })

  it('should return the error message for a string', () => {
    const error = 'Test error'
    expect(getErrorMessage(error)).toBe('Test error')
  })

  it('should return the default message for a value without one', () => {
    expect(getErrorMessage(123)).toBe(DEFAULT_ERROR_MESSAGE)
    expect(getErrorMessage({}, 'Could not save')).toBe('Could not save')
  })

  it('should read the message of a JSON error', () => {
    expect(getErrorMessage('{"message":"Title is required"}')).toBe('Title is required')
  })

  it('should put each message of a JSON list on its own line', () => {
    const issues = [{ message: 'Title is required' }, { path: ['id'] }, { message: 'Too long' }]
    expect(getErrorMessage(JSON.stringify(issues))).toBe('Title is required\nToo long')
  })

  it.each(['{"code":"BAD_REQUEST"}', '[]'])('should not show the raw JSON of %s', (error) => {
    expect(getErrorMessage(error)).toBe(DEFAULT_ERROR_MESSAGE)
  })
})
