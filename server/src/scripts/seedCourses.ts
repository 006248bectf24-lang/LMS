import { connectDB, disconnectDB } from '../config/db';
import { Course } from '../models/Course';
import { Lesson } from '../models/Lesson';
import { Module } from '../models/Module';
import { User } from '../models/User';
import { seedMissingCourseResources } from './courseLearningResources';
import { demoCourses } from './demoCourses';

async function seedCourses() {
  await connectDB();

  try {
    const instructor = await User.findOne({ role: 'instructor', isApproved: true });
    if (!instructor) {
      throw new Error('No approved instructor exists. Create or seed an instructor first.');
    }

    let addedCount = 0;
    for (const [index, courseData] of demoCourses.entries()) {
      const existingCourse = await Course.findOne({ title: courseData.title });
      if (existingCourse) continue;

      const course = await Course.create({
        title: courseData.title,
        description: courseData.description,
        category: courseData.category,
        level: courseData.level,
        instructor: instructor._id,
        status: 'published',
        sequentialUnlock: courseData.sequentialUnlock,
        enrollmentCount: index + 18,
        thumbnail: courseData.thumbnail,
      });

      const module = await Module.create({
        course: course._id,
        title: `Module 1: ${courseData.moduleTitle}`,
        order: 0,
      });

      await Lesson.create({
        course: course._id,
        module: module._id,
        title: courseData.lessonTitle,
        order: 0,
        type: 'text',
        durationMinutes: 20,
        content: `# ${courseData.lessonTitle}\n\nThis module introduces the essential concepts, practical decisions, and professional workflows used in ${courseData.title}.`,
      });
      addedCount += 1;
    }

    console.log(`[Seed] Added ${addedCount} demo courses; existing courses were preserved.`);
    const resources = await seedMissingCourseResources();
    console.log(
      `[Seed] Added ${resources.videos} videos, ${resources.quizzes} quizzes, and ${resources.assignments} assignments; updated ${resources.assignmentInstructionsUpdated} demo assignment briefs.`
    );
  } finally {
    await disconnectDB();
  }
}

seedCourses().catch((err: unknown) => {
  console.error('[Seed Courses Error]', err);
  process.exitCode = 1;
});
