import mongoose from 'mongoose';
import { Enrollment } from '../models/Enrollment';
import { Lesson } from '../models/Lesson';
import { Module } from '../models/Module';

/**
 * Pure helper to calculate percentage progress safely (0..100).
 */
export function calculateProgressPercent(completedCount: number, totalLessons: number): number {
  if (totalLessons <= 0) return 0;
  const clamped = Math.max(0, Math.min(completedCount, totalLessons));
  return Math.round((clamped / totalLessons) * 100);
}

/**
 * Checks whether a target lesson is unlocked given ordered course lesson IDs,
 * the student's completed lesson IDs, and the course's sequentialUnlock setting.
 */
export function isLessonUnlocked(
  orderedLessonIds: string[],
  completedLessonIds: string[],
  targetLessonId: string,
  sequentialUnlock: boolean
): boolean {
  if (!sequentialUnlock) return true;
  const idx = orderedLessonIds.indexOf(targetLessonId);
  if (idx === -1) return false;
  if (idx === 0) return true;
  const completedSet = new Set(completedLessonIds);
  // Every preceding lesson in curriculum order must be completed
  for (let i = 0; i < idx; i++) {
    if (!completedSet.has(orderedLessonIds[i])) {
      return false;
    }
  }
  return true;
}

/**
 * Returns all lesson IDs of a course sorted by module.order then lesson.order.
 */
export async function getOrderedCourseLessonIds(
  courseId: string | mongoose.Types.ObjectId
): Promise<string[]> {
  const modules = await Module.find({ course: courseId }).sort({ order: 1, createdAt: 1 });
  const lessons = await Lesson.find({ course: courseId }).sort({ order: 1, createdAt: 1 });

  const lessonsByModule = new Map<string, string[]>();
  for (const lesson of lessons) {
    const key = lesson.module.toString();
    const list = lessonsByModule.get(key) || [];
    list.push(lesson._id.toString());
    lessonsByModule.set(key, list);
  }

  const ordered: string[] = [];
  for (const mod of modules) {
    const modLessons = lessonsByModule.get(mod._id.toString()) || [];
    ordered.push(...modLessons);
  }
  return ordered;
}

/**
 * Recalculates and persists progressPercent for a student's enrollment.
 */
export async function syncEnrollmentProgress(
  enrollmentId: string | mongoose.Types.ObjectId
): Promise<InstanceType<typeof Enrollment> | null> {
  const enrollment = await Enrollment.findById(enrollmentId);
  if (!enrollment) return null;

  const orderedIds = await getOrderedCourseLessonIds(enrollment.course);
  const validSet = new Set(orderedIds);
  // Remove any completed IDs for lessons that may have been deleted
  enrollment.completedLessons = enrollment.completedLessons.filter((id) =>
    validSet.has(id.toString())
  );

  enrollment.progressPercent = calculateProgressPercent(
    enrollment.completedLessons.length,
    orderedIds.length
  );

  await enrollment.save();
  return enrollment;
}
