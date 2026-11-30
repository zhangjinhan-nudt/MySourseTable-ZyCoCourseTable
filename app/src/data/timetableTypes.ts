import type { Course, Semester } from '../constants'

export interface TimetableBundle {
  id: string
  semester: Semester
  courses: Course[]
}
