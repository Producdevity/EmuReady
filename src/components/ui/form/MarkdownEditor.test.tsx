import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { type ComponentProps, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'
import { MarkdownEditor } from './MarkdownEditor'

type EditorProps = ComponentProps<typeof MarkdownEditor>

function Harness(props: Partial<EditorProps>) {
  const [value, setValue] = useState(props.value)
  return <MarkdownEditor label="Notes" {...props} value={value} onChange={setValue} />
}

function getText() {
  return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Notes' })
}

describe('MarkdownEditor', () => {
  it('links its label and its error to the field', () => {
    render(<Harness error="Write something first" />)
    expect(getText()).toBeInvalid()
    expect(getText()).toHaveAccessibleDescription('Write something first')
  })

  it.each([
    ['Bold', '**bold text**'],
    ['Link', '[link text](https://example.com)'],
    ['Quote', '> quoted text'],
  ])('%s starts with a sample in an empty field', async (title, expected) => {
    render(<Harness value={null} />)
    await userEvent.click(screen.getByRole('button', { name: title }))
    expect(getText()).toHaveValue(expected)
  })

  it('formats the selected text and puts the cursor after it', async () => {
    render(<Harness value="Runs at 60 fps" />)
    getText().setSelectionRange(8, 14)
    await userEvent.click(screen.getByRole('button', { name: 'Bold' }))
    expect(getText()).toHaveValue('Runs at **60 fps**')
    await waitFor(() => expect(getText()).toHaveFocus())
    expect(getText().selectionStart).toBe(16)
  })

  it.each([
    ['Bullet List', 'the line with the cursor', [10, 10], 'Intro\n- First\nSecond\nEnd'],
    ['Quote', 'a whole selected line', [6, 12], 'Intro\n> First\nSecond\nEnd'],
    ['Numbered List', 'every selected line', [8, 14], 'Intro\n1. First\n2. Second\nEnd'],
  ])('%s formats %s', async (title, _lines, [start, end], expected) => {
    render(<Harness value={'Intro\nFirst\nSecond\nEnd'} />)
    getText().setSelectionRange(start, end)
    await userEvent.click(screen.getByRole('button', { name: title }))
    expect(getText()).toHaveValue(expected)
  })

  it('keeps the field, its cursor and its size while the preview is shown', async () => {
    render(<Harness value="**Great**" />)
    const field = getText()
    field.setSelectionRange(3, 3)
    await userEvent.click(screen.getByRole('button', { name: 'Expand editor' }))
    await userEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(screen.getByText('Great').tagName).toBe('STRONG')
    expect(screen.getByRole('button', { name: 'Bold' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Collapse editor' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
    expect(getText()).toBe(field)
    expect(field.selectionStart).toBe(3)
  })

  it('is as high as its rows and can be expanded', async () => {
    render(<Harness rows={2} />)
    const box = getText().parentElement
    expect(box?.style.height).toBe('4rem')
    expect(box).toHaveStyle({ height: '64px' })
    await userEvent.click(screen.getByRole('button', { name: 'Expand editor' }))
    expect(box?.style).toMatchObject({ height: '37.5rem', minHeight: '4rem' })
    expect(box).toHaveStyle({ height: '600px', minHeight: '64px' })
  })

  it('counts the characters and warns near the limit', () => {
    const { rerender } = render(<MarkdownEditor value="a" maxLength={10} onChange={vi.fn()} />)
    expect(screen.getByText('1/10')).toHaveClass('text-gray-500')
    rerender(<MarkdownEditor value={'a'.repeat(10)} maxLength={10} onChange={vi.fn()} />)
    expect(screen.getByText('10/10')).toHaveClass('text-orange-600')
    rerender(<MarkdownEditor value={'a'.repeat(11)} maxLength={10} onChange={vi.fn()} />)
    expect(screen.getByText('11/10')).toHaveClass('text-red-600')
  })

  it('cannot be changed when disabled', () => {
    render(<Harness value="Read only" disabled />)
    expect(getText()).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Bold' })).toBeDisabled()
  })

  describe('when the form reports an error on it', () => {
    function Form() {
      const { control, handleSubmit } = useForm({ defaultValues: { notes: '' } })
      return (
        <form onSubmit={handleSubmit(vi.fn())}>
          <Controller
            name="notes"
            control={control}
            rules={{ required: true }}
            render={({ field }) => <MarkdownEditor {...field} label="Notes" />}
          />
          <button type="submit">Save</button>
        </form>
      )
    }

    it('gets the focus', async () => {
      render(<Form />)
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(getText()).toHaveFocus())
    })

    it('leaves the preview so that the text can get the focus', async () => {
      render(<Form />)
      await userEvent.click(screen.getByRole('button', { name: 'Preview' }))
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(getText()).toHaveFocus())
      expect(getText()).not.toHaveClass('hidden')
      expect(screen.getByRole('button', { name: 'Preview' })).toBeInTheDocument()
    })
  })
})
