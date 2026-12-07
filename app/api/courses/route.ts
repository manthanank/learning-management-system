import { NextResponse } from "next/server";
import { COURSES, Course } from "@/lib/data";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";

let serverCourses: Course[] = [...COURSES];

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const level = searchParams.get("level");
  const query = searchParams.get("q")?.toLowerCase();

  let courses = [...serverCourses];

  if (isDatabaseConfigured()) {
    try {
      const dbCourses = await prisma.course.findMany({
        include: { modules: { include: { lessons: true } } },
        orderBy: { createdAt: "desc" },
      });
      if (dbCourses && dbCourses.length > 0) {
        courses = dbCourses.map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          subtitle: c.subtitle,
          category: "frontend" as const,
          level: (c.level === "ADVANCED" ? "Advanced" : "Intermediate") as Course["level"],
          duration: `${c.durationHours} Hours`,
          lessonsCount: c.modules.reduce((acc, m) => acc + m.lessons.length, 0) || 12,
          studentsCount: c.studentsCount,
          rating: c.rating,
          reviewsCount: 140,
          price: c.price,
          originalPrice: Math.round(c.price * 1.5),
          thumbnail: c.thumbnail,
          instructor: {
            name: c.instructorName,
            role: "Principal Architect",
            company: "Enterprise Ecosystem",
            avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
          },
          skills: ["Next.js", "TypeScript", "React"],
          modules: c.modules.map((m) => ({
            id: m.id,
            title: m.title,
            lessons: m.lessons.map((l) => ({
              id: l.id,
              title: l.title,
              duration: `${l.durationMinutes}m`,
              videoMinutes: l.durationMinutes,
              videoUrl: l.videoUrl,
              summary: l.title,
            })),
          })),
        }));
      }
    } catch (e) {
      console.warn("[Courses API] Database query error, using in-memory:", (e as Error).message);
    }
  }

  let filtered = [...courses];

  if (category && category !== "all") {
    filtered = filtered.filter((c) => c.category === category);
  }

  if (level && level !== "all") {
    filtered = filtered.filter((c) => c.level.toLowerCase() === level.toLowerCase());
  }

  if (query) {
    filtered = filtered.filter(
      (c) =>
        c.title.toLowerCase().includes(query) ||
        c.subtitle.toLowerCase().includes(query) ||
        c.skills.some((s) => s.toLowerCase().includes(query))
    );
  }

  return NextResponse.json({
    success: true,
    count: filtered.length,
    courses: filtered,
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.title || !body.category) {
      return NextResponse.json({ error: "Title and category are required" }, { status: 400 });
    }

    const newCourse: Course = {
      id: `crs-${Date.now()}`,
      slug: body.slug || body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      title: body.title,
      subtitle: body.subtitle || "",
      category: body.category || "frontend",
      level: body.level || "Intermediate",
      duration: body.duration || "12 Hours",
      lessonsCount: body.lessonsCount || 10,
      studentsCount: 1,
      rating: 5.0,
      reviewsCount: 1,
      price: body.price ? Number(body.price) : 0,
      originalPrice: body.originalPrice ? Number(body.originalPrice) : 99,
      thumbnail: body.thumbnail || "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&q=80",
      instructor: body.instructor || {
        name: "Staff Engineering Team",
        role: "Lead Architect",
        company: "Synapse Engineering",
        avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&q=80",
      },
      skills: body.skills || ["Next.js", "TypeScript"],
      modules: body.modules || [],
    };

    serverCourses = [newCourse, ...serverCourses];

    if (isDatabaseConfigured()) {
      try {
        const parsedDuration = parseInt(String(newCourse.duration), 10) || 12;
        await prisma.course.create({
          data: {
            id: newCourse.id,
            title: newCourse.title,
            slug: `${newCourse.slug}-${Date.now()}`,
            subtitle: newCourse.subtitle,
            description: body.description || newCourse.subtitle || newCourse.title,
            thumbnail: newCourse.thumbnail,
            instructorName: newCourse.instructor.name,
            instructorBio: newCourse.instructor.role,
            level: String(newCourse.level).toUpperCase(),
            durationHours: parsedDuration,
            rating: newCourse.rating,
            studentsCount: newCourse.studentsCount,
            price: newCourse.price,
            ...(newCourse.modules.length > 0
              ? {
                  modules: {
                    create: newCourse.modules.map((m, idx) => ({
                      title: m.title,
                      order: idx + 1,
                      lessons: {
                        create: (m.lessons || []).map((l, lIdx) => ({
                          title: l.title,
                          durationMinutes: Number(l.videoMinutes) || 15,
                          videoUrl: l.videoUrl || "https://cdn.example.com/lesson.mp4",
                          order: lIdx + 1,
                        })),
                      },
                    })),
                  },
                }
              : {}),
          },
        });
      } catch (dbErr) {
        console.warn("[Courses API] Database create error, stored in memory:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Course curriculum published",
      course: newCourse,
    });
  } catch (error) {
    return NextResponse.json({ error: "Failed to create course" }, { status: 500 });
  }
}

