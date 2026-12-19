import { Select } from '@/components/ui/input'
import type { Student } from '@/types/data'

export function StudentSelect({
  students,
  value,
  onChange,
  disabled = false,
  label = 'Student',
}: {
  students: Student[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  label?: string
}) {
  const id = `student-select-${label.toLowerCase().replaceAll(' ', '-')}`
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <Select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || students.length === 0}
      >
        {students.length > 0 && !value && <option value="">Choose a student</option>}
        {students.length === 0 && <option value="">No accessible students</option>}
        {students.map((student) => (
          <option value={student.student_id} key={student.student_id}>
            {student.name} · {student.student_id}
          </option>
        ))}
      </Select>
    </div>
  )
}
