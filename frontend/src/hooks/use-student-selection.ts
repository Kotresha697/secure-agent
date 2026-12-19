import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useIdentity } from '@/context/hooks'
import type { Student } from '@/types/data'

export function useStudentSelection(students: Student[]) {
  const { studentId, setStudentId: remember } = useIdentity()
  const [params, setParams] = useSearchParams()
  const requested = params.get('student') ?? studentId
  const activeStudent = students.find((item) => item.student_id === requested)?.student_id
    ?? students[0]?.student_id ?? ''

  // Resolve directory links only after list_students has established the caller's scope.
  useEffect(() => {
    if (!activeStudent) return
    remember(activeStudent)
    if (params.has('student') && params.get('student') !== activeStudent) {
      const next = new URLSearchParams(params)
      next.set('student', activeStudent)
      setParams(next, { replace: true })
    }
  }, [activeStudent, params, remember, setParams])

  function setStudentId(id: string) {
    const next = new URLSearchParams(params)
    next.set('student', id)
    setParams(next, { replace: true })
  }

  return { activeStudent, setStudentId }
}
