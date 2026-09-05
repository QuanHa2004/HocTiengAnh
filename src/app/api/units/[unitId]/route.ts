import { requireUser } from "@/lib/auth";
import { query, queryOne, type Row } from "@/lib/db";
import { ApiError, ok, parseId, route } from "@/lib/http";

export const dynamic = "force-dynamic";

interface UnitRow extends Row {
  id: number;
  course_id: number;
  title: string;
  description: string | null;
  color_hex: string;
  lesson_count: number;
  section_title: string;
  lessons_completed: number | null;
  is_completed: number | null;
}

interface LessonRow extends Row {
  id: number;
  position: number;
  title: string | null;
  lesson_type: "lesson" | "unit_test";
  xp_reward: number;
  exercise_count: number;
  status: string | null;
  best_accuracy: number | null;
  times_completed: number | null;
}

/** GET /api/units/:unitId — chi tiết một unit (dùng cho popup khi bấm header). */
export const GET = route(
  async (_request: Request, ctx: { params: Promise<{ unitId: string }> }) => {
    const user = await requireUser();
    const { unitId: raw } = await ctx.params;
    const unitId = parseId(raw, "unitId");

    const unit = await queryOne<UnitRow>(
      `SELECT u.id, u.course_id, u.title, u.description, u.color_hex, u.lesson_count,
              s.title AS section_title,
              uup.lessons_completed, uup.is_completed
         FROM units u
         JOIN sections s ON s.id = u.section_id
         LEFT JOIN user_unit_progress uup ON uup.unit_id = u.id AND uup.user_id = ?
        WHERE u.id = ? AND u.is_published = 1
        LIMIT 1`,
      [user.id, unitId],
    );
    if (!unit) throw ApiError.notFound("Unit khong ton tai");

    const lessons = await query<LessonRow>(
      `SELECT l.id, l.position, l.title, l.lesson_type, l.xp_reward, l.exercise_count,
              ulp.status, ulp.best_accuracy, ulp.times_completed
         FROM lessons l
         LEFT JOIN user_lesson_progress ulp
                ON ulp.lesson_id = l.id AND ulp.user_id = ?
        WHERE l.unit_id = ? AND l.is_published = 1
        ORDER BY l.position`,
      [user.id, unitId],
    );

    return ok({
      unit: {
        id: unit.id,
        courseId: unit.course_id,
        title: unit.title,
        description: unit.description,
        colorHex: unit.color_hex,
        sectionTitle: unit.section_title,
        lessonCount: unit.lesson_count,
        lessonsCompleted: unit.lessons_completed ?? 0,
        isCompleted: unit.is_completed === 1,
      },
      lessons: lessons.map((l) => ({
        lessonId: l.id,
        position: l.position,
        title: l.title ?? `Bai ${l.position}`,
        lessonType: l.lesson_type,
        xpReward: l.xp_reward,
        exerciseCount: l.exercise_count,
        completed: l.status === "completed",
        bestAccuracy: l.best_accuracy ?? 0,
        timesCompleted: l.times_completed ?? 0,
      })),
    });
  },
);
