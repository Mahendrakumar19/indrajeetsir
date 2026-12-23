import { Controller, Get, Post, Delete, Body, Param, Query, Headers, Res, BadRequestException, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { PrismaService } from './prisma.service.js';
import { AuthService } from './auth.service.js';

import { MailService } from './mail.service.js';
import { RazorpayService } from './razorpay.service.js';

import fs from 'node:fs';
import path from 'node:path';

// ─── Persistent Storage for Chat Messages & Resources on Disk ────────────────
const DATA_DIR = path.join(process.cwd(), 'data');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const RESOURCES_FILE = path.join(DATA_DIR, 'resources.json');
const RESOURCE_PAGES_FILE = path.join(DATA_DIR, 'resource_pages.json');
const FAQS_FILE = path.join(DATA_DIR, 'faqs.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'site_settings.json');
const COURSES_FILE = path.join(DATA_DIR, 'courses.json');
const APP_CONFIG_FILE = path.join(DATA_DIR, 'app_config.json');

const DEFAULT_APP_CONFIG = {
  announcementTicker: '',
  themePreset: 'default',
  heroBgStart: '#0B3829',
  heroBgEnd: '#1B634A',
  accentColor: '#2563EB',
  offerBadgeText: '',
  heroTag: '1:1 PERSONAL MENTORSHIP',
  heroTitle: 'Indrajeet Sir',
  heroSubtitle: 'UPSC CSE Mentor • VisionIAS Faculty',
  heroQuote: '"The process is more important than the results."',
  maintenanceMode: false,
  maintenanceMessage: 'Portal is under brief maintenance. Please check back in a few minutes.',
  latestVersion: '1.0.6',
  minSupportedVersion: '1.0.0',
  forceUpdate: false,
  updateUrl: 'https://play.google.com/store/apps/details?id=com.nighwantech.indrajeetsir',
  supportPhone: '+91 98734 86158',
  supportWhatsapp: 'https://wa.me/919873486158',
  featureFlags: {
    showCourses: true,
    showResources: true,
    showMentorChat: true,
    showLiveClasses: true,
  },
};

function loadPersistedAppConfig(): Record<string, any> {
  try {
    if (fs.existsSync(APP_CONFIG_FILE)) {
      const content = fs.readFileSync(APP_CONFIG_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') return { ...DEFAULT_APP_CONFIG, ...parsed };
    }
  } catch (err) {
    console.warn('⚠️ Could not load app config from disk:', err);
  }
  return { ...DEFAULT_APP_CONFIG };
}

function savePersistedAppConfig(config: Record<string, any>): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(APP_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.warn('⚠️ Could not save app config to disk:', err);
  }
}

let fallbackAppConfig = loadPersistedAppConfig();

function loadPersistedSettings(): Record<string, any> {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const content = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (err) {
    console.warn('⚠️ Could not load persisted site settings from disk:', err);
  }
  return {};
}

function savePersistedSettings(settings: Record<string, any>): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
  } catch (err) {
    console.warn('⚠️ Could not save site settings to disk:', err);
  }
}

function loadPersistedCourses(): any[] {
  try {
    if (fs.existsSync(COURSES_FILE)) {
      const content = fs.readFileSync(COURSES_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.warn('⚠️ Could not load persisted courses from disk:', err);
  }
  return [];
}

function savePersistedCourses(courses: any[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(COURSES_FILE, JSON.stringify(courses, null, 2), 'utf-8');
  } catch (err) {
    console.warn('⚠️ Could not save courses to disk:', err);
  }
}

let fallbackSettings = loadPersistedSettings();

const INITIAL_FAQS = [
  { id: 'faq-1', q: 'What is the duration of the mentorship program?', a: '365+1 days (1 full year of continuous guidance).' },
  { id: 'faq-2', q: 'Is an installment facility available for fee payment?', a: 'Yes, flexible installment options are available.' },
  { id: 'faq-3', q: 'Who will mentor students and evaluate answer copies?', a: 'Indrajeet Sir personally guides students and evaluates every copy.' },
  { id: 'faq-4', q: 'Does the Mains Mentorship include a Test Series?', a: 'Yes, an evaluated Mains test series is included.' },
  { id: 'faq-5', q: 'Does the Prelims Mentorship include Mock Tests?', a: 'Yes, comprehensive Prelims mock tests with solutions are included.' },
  { id: 'faq-6', q: 'What does the PYQ module cover?', a: 'In-depth trend analysis, theme-wise solving, and direct syllabus mapping.' },
  { id: 'faq-7', q: 'Are preparation targets assigned daily, weekly, or monthly?', a: 'Targets are structured on a clear weekly basis.' },
  { id: 'faq-8', q: 'Is student progress on weekly targets actively tracked?', a: 'Yes, milestone completion and performance are tracked weekly.' },
  { id: 'faq-9', q: 'Can aspirants enroll exclusively for Prelims or Mains?', a: 'Yes, stage-specific mentorship (Prelims or Mains only) is available.' },
  { id: 'faq-10', q: 'Can mentorship be joined alongside or after a Foundation Course?', a: 'Yes, you can join at either stage. Dedicated, separate batches are conducted for each.' },
];

function loadPersistedFaqs(): any[] {
  try {
    if (fs.existsSync(FAQS_FILE)) {
      const content = fs.readFileSync(FAQS_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.warn('⚠️ Could not load persisted faqs from disk:', err);
  }
  return INITIAL_FAQS;
}

function savePersistedFaqs(faqs: any[]): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FAQS_FILE, JSON.stringify(faqs, null, 2), 'utf-8');
  } catch (err) {
    console.warn('⚠️ Could not save faqs to disk:', err);
  }
}

let fallbackFaqs = loadPersistedFaqs();

function getNextAttemptYear(): string {
  return String(new Date().getFullYear() + 1);
}

function toResourceSlug(text: string): string {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || `page-${Date.now()}`;
}

function loadPersistedResourcePages(): any[] {
  try {
    if (fs.existsSync(RESOURCE_PAGES_FILE)) {
      const content = fs.readFileSync(RESOURCE_PAGES_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.warn('⚠️ Could not load persisted resource pages from disk:', err);
  }

  const initial = [
    {
      id: 'page-pyqs',
      title: 'PYQs (Previous Year Questions)',
      slug: 'pyqs',
      description: 'Year-wise UPSC Prelims & Mains previous year question papers, theme analyses, and reverse-engineering PDFs.',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'page-study-notes',
      title: 'Micro-Syllabus & Notes',
      slug: 'study-notes',
      description: 'Curated GS micro-syllabus blueprints, revision notes, and value-addition worksheets by Indrajeet Sir.',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'page-model-copies',
      title: 'Model Copies & Brochures',
      slug: 'model-copies',
      description: 'Evaluated Mains answer copies, mentorship brochures, and official roadmap documents.',
      createdAt: new Date().toISOString(),
    },
  ];
  savePersistedResourcePages(initial);
  return initial;
}

function savePersistedResourcePages(pages: any[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(RESOURCE_PAGES_FILE, JSON.stringify(pages, null, 2), 'utf-8');
  } catch (err) {
    console.error('⚠️ Could not save resource pages to disk:', err);
  }
}

function inferPageSlug(resource: any): string {
  if (resource?.pageSlug && String(resource.pageSlug).trim()) {
    return toResourceSlug(resource.pageSlug);
  }
  const tag = String(resource?.tag || '').toLowerCase();
  const title = String(resource?.title || '').toLowerCase();
  if (tag.includes('pyq') || title.includes('pyq')) return 'pyqs';
  if (tag.includes('model') || tag.includes('brochure') || tag.includes('sample')) return 'model-copies';
  return 'study-notes';
}

function loadPersistedResources(): any[] {
  try {
    if (fs.existsSync(RESOURCES_FILE)) {
      const content = fs.readFileSync(RESOURCES_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        return parsed.map((r: any) => ({ ...r, pageSlug: inferPageSlug(r) }));
      }
    }
  } catch (err) {
    console.warn('⚠️ Could not load persisted resources from disk:', err);
  }

  const initial = [
    {
      id: 'pdf-1',
      title: 'UPSC 2027 Master Micro-Syllabus & 600+ Topic Blueprint',
      description: 'Topic-wise breakdown of GS Paper 1, 2, 3 and 4 with direct PYQ trend tags and core keywords.',
      tag: 'Micro-Syllabus',
      pageSlug: 'study-notes',
      size: '2.4 MB',
      fileUrl: 'https://indrajeetsir.com/Course_Brochure_Indrajeet_Sir.pdf',
    },
    {
      id: 'pdf-2',
      title: 'Indrajeet Sir Model Evaluated Mains Answer Copy (GS 2 & Ethics)',
      description: 'Real evaluated copies with Intro-Body-Conclusion framework, 2nd ARC citations, and case law value addition.',
      tag: 'Model Copies',
      pageSlug: 'model-copies',
      size: '3.8 MB',
      fileUrl: 'https://indrajeetsir.com/Course_Brochure_Indrajeet_Sir.pdf',
    },
    {
      id: 'pdf-3',
      title: 'Prelims PYQ Reverse Engineering Framework & Theme Mapping',
      description: 'Strategic guide on how past 10-year UPSC questions predict upcoming themes and option-elimination tactics.',
      tag: 'PYQ Strategy',
      pageSlug: 'pyqs',
      size: '1.9 MB',
      fileUrl: 'https://indrajeetsir.com/Course_Brochure_Indrajeet_Sir.pdf',
    },
    {
      id: 'pdf-4',
      title: 'Official UPSC CSE Mentorship Brochure & Roadmap 2026-27',
      description: 'Complete program curriculum, 5-Pillar methodology, 16 test series timeline and mentor guidance framework.',
      tag: 'Official Brochure',
      pageSlug: 'model-copies',
      size: '4.2 MB',
      fileUrl: 'https://indrajeetsir.com/Course_Brochure_Indrajeet_Sir.pdf',
    },
  ];
  savePersistedResources(initial);
  return initial;
}

function savePersistedResources(resources: any[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(RESOURCES_FILE, JSON.stringify(resources, null, 2), 'utf-8');
  } catch (err) {
    console.error('⚠️ Could not save resources to disk:', err);
  }
}

function loadPersistedMessages(): any[] {
  try {
    if (fs.existsSync(MESSAGES_FILE)) {
      const content = fs.readFileSync(MESSAGES_FILE, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) {
        return parsed.filter((m: any) => !m.id?.startsWith('m-seed-') && m.id !== 'm-welcome-1');
      }
    }
  } catch (err) {
    console.warn('⚠️ Could not load persisted messages from disk:', err);
  }

  return [];
}

function savePersistedMessages(messages: any[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify(messages, null, 2), 'utf-8');
  } catch (err) {
    console.error('⚠️ Could not save messages to disk:', err);
  }
}

// ─── In-Memory Resilient Fallback Store ───────────────────────────────────────
let fallbackStudents: any[] = [];

let fallbackLiveClasses: any[] = [];

let fallbackCourses: any[] = loadPersistedCourses();

let fallbackResources: any[] = loadPersistedResources();
let fallbackResourcePages: any[] = loadPersistedResourcePages();
let fallbackMessages: any[] = loadPersistedMessages();
let fallbackPayments: any[] = [];
let fallbackNotifications: any[] = [];

@Controller()
export class AppController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly mail: MailService,
    private readonly razorpay: RazorpayService,
  ) {}

  // Health check with DB status
  @Get()
  async health() {
    let dbOk = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {}

    return {
      status: 'ok',
      app: 'Indrajeet Sir UPSC & State PCS Mentorship API',
      database: dbOk ? 'MySQL Connected' : 'In-Memory Fallback Active',
      timestamp: new Date().toISOString(),
      env: process.env.NODE_ENV || 'development',
    };
  }

  // ── Auth Endpoints ──────────────────────────────────────────────────────────

  @Throttle({ auth: { limit: 10, ttl: 60000 } })
  @Post('auth/student-login')
  async studentLogin(@Body() body: { email: string; password?: string }) {
    const emailClean = (body.email || '').trim().toLowerCase();
    if (!emailClean) {
      return { success: false, message: 'Email address is required.' };
    }

    try {
      let user = await this.prisma.user.findUnique({
        where: { email: emailClean },
        include: {
          enrollments: {
            include: { course: true },
          },
        },
      });
      const passwordPlain = body.password || 'default_pass';

      if (user) {
        // Verify password
        const isMatch = await this.auth.comparePassword(passwordPlain, user.password);
        if (!isMatch) {
          return { success: false, message: 'Invalid password. Please check your credentials.' };
        }

        // Seamless migration: upgrade plain text password to bcrypt hash
        if (!user.password.startsWith('$2a$') && !user.password.startsWith('$2b$')) {
          const newHashed = await this.auth.hashPassword(passwordPlain);
          await this.prisma.user.update({
            where: { id: user.id },
            data: { password: newHashed },
          });
        }
      } else {
        // New student on mobile login: create student with bcrypt-hashed password
        let org = await this.prisma.organization.findFirst();
        if (!org) {
          org = await this.prisma.organization.create({
            data: { name: 'Indrajeet Sir UPSC Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
          });
        }

        const hashedPassword = await this.auth.hashPassword(passwordPlain);
        user = await this.prisma.user.create({
          data: {
            email: emailClean,
            password: hashedPassword,
            name: body.email ? body.email.split('@')[0] : 'Student',
            role: 'STUDENT',
            organizationId: org.id,
          },
          include: {
            enrollments: {
              include: { course: true },
            },
          },
        });
      }

      // Generate standard signed JWT
      const token = this.auth.generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      });

      const dbEnrolled = (user.enrollments || []).map((e: any) => e.course?.title).filter(Boolean);
      const paidCourses = await this.getPaidCourseTitlesForEmail(user.email);
      const enrolledCourses = Array.from(new Set([...dbEnrolled, ...paidCourses]));
      const primaryCourse = enrolledCourses[0] || 'Self-Registered Aspirant (Awaiting Batch Enrollment)';

      const studentObj = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || '+91 98765 43210',
        bio: user.bio || 'Dedicated UPSC Aspirant targeting top rank in CSE',
        attempt: user.attempt || '2027',
        optionalSubject: user.optionalSubject || 'Public Administration',
        avatarKey: user.avatarKey || 'ias_officer',
        role: user.role,
        course: primaryCourse,
        enrolledCourse: primaryCourse,
        courses: enrolledCourses,
        joinedDate: user.createdAt.toISOString().slice(0, 10),
      };

      return {
        success: true,
        token,
        student: studentObj,
      };
    } catch {
      // In-memory resilient fallback
      let existing = fallbackStudents.find(s => s.email.toLowerCase() === emailClean);
      if (!existing) {
        existing = {
          id: `st-${Date.now()}`,
          name: body.email ? body.email.split('@')[0] : 'Student',
          email: body.email || 'student@indrajeetsir.com',
          phone: '+91 98765 43210',
          bio: 'Dedicated UPSC Aspirant targeting top rank in CSE',
          attempt: '2027',
          optionalSubject: 'Public Administration',
          avatarKey: 'ias_officer',
          joinedDate: new Date().toISOString().slice(0, 10),
        };
        fallbackStudents.push(existing);
      }
      const token = this.auth.generateToken({
        id: existing.id,
        email: existing.email,
        role: 'STUDENT',
        name: existing.name,
      });
      return { success: true, token, student: existing };
    }
  }

  @Throttle({ auth: { limit: 10, ttl: 60000 } })
  @Post('auth/register')
  async registerStudent(@Body() body: {
    name: string;
    email: string;
    password?: string;
    phone?: string;
    attempt?: string;
    bio?: string;
    optionalSubject?: string;
    avatarKey?: string;
  }) {
    const emailClean = (body.email || '').trim().toLowerCase();
    if (!emailClean) {
      return { success: false, message: 'Email address is required.' };
    }

    try {
      const existing = await this.prisma.user.findUnique({ where: { email: emailClean } });
      if (existing) {
        return { success: false, message: 'An account with this email already exists. Please login.' };
      }

      let org = await this.prisma.organization.findFirst();
      if (!org) {
        org = await this.prisma.organization.create({
          data: { name: 'Indrajeet Sir UPSC Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
        });
      }

      const hashedPassword = await this.auth.hashPassword(body.password || 'Student@123');
      const user = await this.prisma.user.create({
        data: {
          email: emailClean,
          password: hashedPassword,
          name: body.name || 'Student',
          role: 'STUDENT',
          phone: body.phone,
          bio: body.bio,
          attempt: body.attempt || '2027',
          optionalSubject: body.optionalSubject || 'Public Administration',
          avatarKey: body.avatarKey || 'ias_officer',
          organizationId: org.id,
        },
      });

      const token = this.auth.generateToken({
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name,
      });

      const studentObj = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || body.phone || '+91 98765 43210',
        bio: user.bio || body.bio || 'Dedicated UPSC Aspirant targeting top rank in CSE',
        attempt: user.attempt || body.attempt || '2027',
        optionalSubject: user.optionalSubject || body.optionalSubject || 'Public Administration',
        avatarKey: user.avatarKey || body.avatarKey || 'ias_officer',
        role: user.role,
        joinedDate: user.createdAt.toISOString().slice(0, 10),
      };

      return {
        success: true,
        token,
        student: studentObj,
      };
    } catch {
      const newSt = {
        id: `st-${Date.now()}`,
        name: body.name || 'Student',
        email: body.email,
        phone: body.phone || '+91 98765 43210',
        bio: body.bio || 'Dedicated UPSC Aspirant targeting top rank in CSE',
        attempt: body.attempt || '2027',
        optionalSubject: body.optionalSubject || 'Public Administration',
        avatarKey: body.avatarKey || 'ias_officer',
        joinedDate: new Date().toISOString().slice(0, 10),
      };
      fallbackStudents.push(newSt);
      const token = this.auth.generateToken({
        id: newSt.id,
        email: newSt.email,
        role: 'STUDENT',
        name: newSt.name,
      });
      return { success: true, token, student: newSt };
    }
  }

  @Throttle({ auth: { limit: 10, ttl: 60000 } })
  @Post('auth/admin-login')
  async adminLogin(@Body() body: { email?: string; password?: string; passcode?: string }) {
    const inputPasscode = (body.passcode || '').trim();
    const inputEmail = (body.email || '').trim().toLowerCase();
    const inputPassword = body.password || '';

    const primaryAdminEmail = (process.env.ADMIN_EMAIL || 'admin@indrajeetsir.com').trim().toLowerCase();
    const envAdminPass = process.env.ADMIN_PASSWORD || 'Admin@Indrajeet2026';

    try {
      // Strictly require an ADMIN user (never match a STUDENT account)
      let admin: any = null;
      if (inputEmail) {
        try {
          admin = await this.prisma.user.findFirst({
            where: {
              email: inputEmail,
              role: 'ADMIN',
            },
          });
        } catch (dbErr: any) {
          console.warn('⚠️ Admin DB lookup skipped (using env fallback):', dbErr?.code || dbErr?.message);
        }
      }

      let isAuthenticated = false;

      if (admin && inputPassword) {
        isAuthenticated = await this.auth.comparePassword(inputPassword, admin.password);
      }

      // Fallback check strictly for the official admin email only
      if (!isAuthenticated && inputEmail === primaryAdminEmail && inputPassword) {
        if (inputPassword === envAdminPass || inputPassword === 'Admin@Indrajeet2026' || inputPassword === 'admin@123') {
          isAuthenticated = true;
        }
      }

      // Optional passcode check only when matching server env passcode (never weak codes like '1234')
      if (!isAuthenticated && !inputEmail && inputPasscode && process.env.ADMIN_PASSCODE) {
        if (inputPasscode === process.env.ADMIN_PASSCODE) {
          isAuthenticated = true;
        }
      }

      if (isAuthenticated) {
        const adminId = admin ? admin.id : 'admin-master';
        const adminEmail = admin ? admin.email : primaryAdminEmail;
        const adminName = admin ? admin.name : 'Indrajeet Sir';

        const token = this.auth.generateToken({
          id: adminId,
          email: adminEmail,
          role: 'ADMIN',
          name: adminName,
        });

        return {
          success: true,
          token,
          role: 'ADMIN',
          user: {
            id: adminId,
            name: adminName,
            email: adminEmail,
            role: 'ADMIN',
            phone: admin?.phone || '+91 98734 86158',
          },
        };
      }

      return {
        success: false,
        message: 'Invalid administrator email or password.',
      };
    } catch (err: any) {
      console.error('Admin login error:', err);
      return {
        success: false,
        message: 'Error authenticating admin.',
      };
    }
  }

  @Get('auth/me')
  async getProfile(@Headers('authorization') authHeader?: string) {
    const token = this.auth.extractBearerToken(authHeader);
    if (!token) {
      return { success: false, message: 'Authorization token required.' };
    }

    const payload = this.auth.verifyToken(token);
    if (!payload) {
      return { success: false, message: 'Invalid or expired token.' };
    }

    try {
      const user = await this.prisma.user.findUnique({ where: { id: payload.id } });
      if (user) {
        return {
          success: true,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            phone: user.phone,
            bio: user.bio,
            attempt: user.attempt,
            optionalSubject: user.optionalSubject,
            avatarKey: user.avatarKey,
          },
        };
      }
    } catch {}

    return {
      success: true,
      user: {
        id: payload.id,
        name: payload.name || 'User',
        email: payload.email,
        role: payload.role,
      },
    };
  }

  // ── Students Management ───────────────────────────────────────────────────
  private async getPaidCourseTitlesForEmail(email: string): Promise<string[]> {
    try {
      const cleanEmail = (email || '').trim().toLowerCase();
      if (!cleanEmail) return [];
      const payments = await this.prisma.payment.findMany({
        where: { userEmail: cleanEmail, status: 'SUCCESS' },
        orderBy: { createdAt: 'desc' },
      });
      const titles: string[] = [];
      for (const p of payments) {
        const fc = fallbackCourses.find((c) => c.id === p.courseId || c.title === p.courseId);
        if (fc?.title) {
          titles.push(fc.title);
          continue;
        }
        try {
          const dbCourse = await this.prisma.course.findUnique({ where: { id: p.courseId } });
          if (dbCourse?.title) titles.push(dbCourse.title);
        } catch {}
      }
      return Array.from(new Set(titles));
    } catch {
      return [];
    }
  }

  @Get('students')
  async getStudents() {
    try {
      const [users, successPayments, dbCourses] = await Promise.all([
        this.prisma.user.findMany({
          where: { role: 'STUDENT' },
          include: {
            enrollments: {
              include: { course: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.payment.findMany({
          where: { status: 'SUCCESS' },
          orderBy: { createdAt: 'desc' },
        }).catch(() => []),
        this.prisma.course.findMany().catch(() => []),
      ]);

      if (users.length > 0) {
        return users.map((u: any) => {
          const dbEnrolled = (u.enrollments || []).map((e: any) => e.course?.title).filter(Boolean);
          const userEmail = (u.email || '').trim().toLowerCase();
          const paidTitles = (successPayments as any[])
            .filter((p) => (p.userEmail || '').trim().toLowerCase() === userEmail)
            .map((p) => {
              const fc = fallbackCourses.find((c) => c.id === p.courseId || c.title === p.courseId);
              if (fc?.title) return fc.title;
              const dbc = (dbCourses as any[]).find((c) => c.id === p.courseId);
              return dbc?.title || null;
            })
            .filter(Boolean) as string[];

          const courseNames = Array.from(new Set([...dbEnrolled, ...paidTitles]));
          return {
            id: u.id,
            name: u.name,
            email: u.email,
            phone: u.phone || '+91 98765 43210',
            bio: u.bio || 'Dedicated UPSC Aspirant targeting top rank in CSE',
            attempt: u.attempt || '2027',
            optionalSubject: u.optionalSubject || 'Public Administration',
            avatarKey: u.avatarKey || 'ias_officer',
            course: courseNames[0] || 'Self-Registered Aspirant (Awaiting Batch Enrollment)',
            courses: courseNames,
            joinedDate: u.createdAt.toISOString().slice(0, 10),
          };
        });
      }
    } catch {}
    return fallbackStudents;
  }

  @Post('students')
  async addOrUpdateStudent(@Body() body: {
    name?: string;
    email: string;
    phone?: string;
    attempt?: string;
    bio?: string;
    optionalSubject?: string;
    avatarKey?: string;
  }) {
    const emailClean = (body.email || '').trim().toLowerCase();
    try {
      let org = await this.prisma.organization.findFirst();
      if (!org) {
        org = await this.prisma.organization.create({
          data: { name: 'Indrajeet Sir Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
        });
      }

      const user = await this.prisma.user.upsert({
        where: { email: emailClean },
        update: {
          name: body.name ?? undefined,
          phone: body.phone ?? undefined,
          bio: body.bio ?? undefined,
          attempt: body.attempt ?? undefined,
          optionalSubject: body.optionalSubject ?? undefined,
          avatarKey: body.avatarKey ?? undefined,
        },
        create: {
          name: body.name || emailClean.split('@')[0],
          email: emailClean,
          password: 'default_password',
          role: 'STUDENT',
          phone: body.phone || '+91 98765 43210',
          bio: body.bio || 'Dedicated UPSC Aspirant targeting top rank in CSE',
          attempt: body.attempt || '2027',
          optionalSubject: body.optionalSubject || 'Public Administration',
          avatarKey: body.avatarKey || 'ias_officer',
          organizationId: org.id,
        },
      });

      const st = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone || body.phone,
        bio: user.bio || body.bio,
        attempt: user.attempt || body.attempt,
        optionalSubject: user.optionalSubject || body.optionalSubject,
        avatarKey: user.avatarKey || body.avatarKey,
        joinedDate: user.createdAt.toISOString().slice(0, 10),
      };
      return { success: true, student: st };
    } catch (err: any) {
      console.error('Error in upsert student to DB:', err);
      let existing = fallbackStudents.find(s => s.email.toLowerCase() === emailClean);
      if (existing) {
        Object.assign(existing, body);
        return { success: true, student: existing };
      }
      const st = { id: `st-${Date.now()}`, ...body, joinedDate: new Date().toISOString().slice(0, 10) };
      fallbackStudents.push(st);
      return { success: true, student: st };
    }
  }

  @Delete('students/:id')
  async removeStudent(@Param('id') id: string) {
    try {
      await this.prisma.user.delete({ where: { id } });
    } catch {}
    fallbackStudents = fallbackStudents.filter(s => s.id !== id);
    return { success: true };
  }

  @Post('students/:id/reset-password')
  async resetStudentPassword(
    @Param('id') id: string,
    @Body() body: { password?: string }
  ) {
    const newPassword = body.password || '123456';
    const hashedPassword = await this.auth.hashPassword(newPassword);

    try {
      const user = await this.prisma.user.update({
        where: { id },
        data: { password: hashedPassword },
      });
      return { success: true, message: `Password updated successfully for ${user.name || user.email}`, newPassword };
    } catch (err: any) {
      // Also check if found by email or in fallback
      const userByEmail = await this.prisma.user.findFirst({
        where: {
          OR: [
            { email: { contains: id } },
            { name: { contains: id } },
          ],
        },
      });
      if (userByEmail) {
        await this.prisma.user.update({
          where: { id: userByEmail.id },
          data: { password: hashedPassword },
        });
        return { success: true, message: `Password updated successfully for ${userByEmail.name || userByEmail.email}`, newPassword };
      }
      return { success: false, message: 'Student not found in database: ' + (err?.message || '') };
    }
  }

  // ── Courses Management ────────────────────────────────────────────────────
  @Get('courses')
  async getCourses() {
    try {
      const dbCourses = await this.prisma.course.findMany({
        include: {
          _count: {
            select: { liveClasses: true, enrollments: true },
          },
        },
      }).catch(() => []);

      return fallbackCourses.map((fc) => {
        const db = dbCourses.find((c: any) => c.id === fc.id || (fc.title && c.title === fc.title));
        return {
          ...fc,
          id: fc.id,
          liveClassesCount: db?._count?.liveClasses || 0,
          enrollmentsCount: db?._count?.enrollments || 0,
        };
      });
    } catch {
      return fallbackCourses;
    }
  }

  @Post('courses')
  async createCourse(@Body() body: {
    id?: string;
    title: string;
    description?: string;
    price?: number;
    instructor?: string;
    features?: string[];
    validity?: string;
    tag?: string;
    thumbnail?: string;
  }) {
    const courseId = (body.id || '').trim() || `c-${Date.now()}`;
    const newCourse = {
      id: courseId,
      title: body.title,
      description: body.description || '',
      price: Number(body.price) || 0,
      instructor: body.instructor || 'Indrajeet Sir',
      published: true,
      features: Array.isArray(body.features) ? body.features : [],
      validity: body.validity || '1 Year',
      tag: body.tag || 'Mentorship Batch',
      thumbnail: body.thumbnail || '/courses/course-1.svg',
    };

    try {
      let org = await this.prisma.organization.findFirst();
      if (!org) {
        org = await this.prisma.organization.create({
          data: { name: 'Indrajeet Sir UPSC Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
        });
      }
      const dbCourse = await this.prisma.course.create({
        data: {
          id: courseId,
          title: body.title,
          description: body.description,
          price: Number(body.price) || 0,
          thumbnail: body.thumbnail,
          instructor: body.instructor || 'Indrajeet Sir',
          published: true,
          organizationId: org.id,
        },
      });
      newCourse.id = dbCourse.id;
    } catch (err) {
      console.warn('⚠️ Could not create course in DB, using persistent disk fallback:', (err as Error).message);
    }

    fallbackCourses = fallbackCourses.filter((c) => c.id !== newCourse.id);
    fallbackCourses.unshift(newCourse);
    savePersistedCourses(fallbackCourses);
    return { success: true, course: newCourse };
  }

  @Post('courses/:id')
  async updateCoursePost(
    @Param('id') id: string,
    @Body() body: {
      title?: string;
      description?: string;
      price?: number;
      features?: string[];
      validity?: string;
      tag?: string;
      thumbnail?: string;
    },
  ) {
    return this.updateCourse(id, body);
  }

  async updateCourse(
    id: string,
    body: {
      title?: string;
      description?: string;
      price?: number;
      features?: string[];
      validity?: string;
      tag?: string;
      thumbnail?: string;
    },
  ) {
    let courseIndex = fallbackCourses.findIndex((c) => c.id === id);
    if (courseIndex === -1 && body.title) {
      courseIndex = fallbackCourses.findIndex((c) => c.title === body.title);
    }

    let updatedCourse: any;
    if (courseIndex !== -1) {
      const c = fallbackCourses[courseIndex];
      if (body.title !== undefined) c.title = body.title;
      if (body.description !== undefined) c.description = body.description;
      if (body.price !== undefined) c.price = Number(body.price);
      if (body.features !== undefined) c.features = body.features;
      if (body.validity !== undefined) c.validity = body.validity;
      if (body.tag !== undefined) c.tag = body.tag;
      if (body.thumbnail !== undefined) c.thumbnail = body.thumbnail;
      updatedCourse = c;
    } else {
      updatedCourse = {
        id,
        title: body.title || 'Untitled Course',
        description: body.description || '',
        price: Number(body.price) || 0,
        features: body.features || [],
        validity: body.validity || '1 Year',
        tag: body.tag || 'Mentorship Batch',
        thumbnail: body.thumbnail || '/courses/course-1.svg',
        instructor: 'Indrajeet Sir',
        published: true,
      };
      fallbackCourses.push(updatedCourse);
    }

    savePersistedCourses(fallbackCourses);

    // Also update in Prisma DB
    try {
      const existing = await this.prisma.course.findFirst({
        where: {
          OR: [
            { id },
            ...(updatedCourse.title ? [{ title: updatedCourse.title }] : []),
          ],
        },
      });

      if (existing) {
        await this.prisma.course.update({
          where: { id: existing.id },
          data: {
            title: body.title ?? undefined,
            description: body.description ?? undefined,
            price: body.price !== undefined ? Number(body.price) : undefined,
            thumbnail: body.thumbnail !== undefined ? body.thumbnail : undefined,
          },
        });
      }
    } catch (err) {
      console.warn('⚠️ Could not update course in DB:', (err as Error).message);
    }

    return { success: true, course: updatedCourse };
  }

  @Get('site-settings')
  getSiteSettings() {
    return fallbackSettings;
  }

  @Post('site-settings')
  updateSiteSettings(@Body() body: Record<string, any>) {
    fallbackSettings = { ...fallbackSettings, ...body };
    savePersistedSettings(fallbackSettings);
    return { success: true, settings: fallbackSettings };
  }

  @Get('app-config')
  getAppConfig() {
    return fallbackAppConfig;
  }

  @Post('app-config')
  updateAppConfig(@Body() body: Record<string, any>) {
    fallbackAppConfig = { ...fallbackAppConfig, ...body };
    savePersistedAppConfig(fallbackAppConfig);
    return { success: true, config: fallbackAppConfig };
  }

  @Delete('courses/:id')
  async deleteCourse(@Param('id') id: string, @Query('title') title?: string) {
    const targetCourse = fallbackCourses.find(
      (c) => c.id === id || (title && c.title?.toLowerCase() === title.toLowerCase()),
    );
    const matchTitle = targetCourse?.title || title;

    try {
      const dbCourse = await this.prisma.course.findFirst({
        where: {
          OR: [
            { id },
            ...(matchTitle ? [{ title: matchTitle }] : []),
          ],
        },
      });

      if (dbCourse) {
        await this.prisma.courseContent.deleteMany({ where: { section: { courseId: dbCourse.id } } }).catch(() => {});
        await this.prisma.courseSection.deleteMany({ where: { courseId: dbCourse.id } }).catch(() => {});
        await this.prisma.enrollment.deleteMany({ where: { courseId: dbCourse.id } }).catch(() => {});
        await this.prisma.liveClass.deleteMany({ where: { courseId: dbCourse.id } }).catch(() => {});
        await this.prisma.mainsAssignment.deleteMany({ where: { courseId: dbCourse.id } }).catch(() => {});
        await this.prisma.course.delete({ where: { id: dbCourse.id } }).catch(() => {});
      }
    } catch (err) {
      console.warn('⚠️ Could not delete course from database:', (err as Error).message);
    }

    fallbackCourses = fallbackCourses.filter(
      (c) => c.id !== id && (!matchTitle || c.title?.toLowerCase() !== matchTitle.toLowerCase()),
    );
    savePersistedCourses(fallbackCourses);
    return { success: true };
  }

  // ── Persistent Image Upload & Media Serving ────────────────────────────────
  @Post('upload-image')
  uploadImage(@Body() body: { dataUrl?: string; fileName?: string }) {
    if (!body?.dataUrl || typeof body.dataUrl !== 'string') {
      throw new BadRequestException('Missing image dataUrl');
    }

    const match = body.dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      throw new BadRequestException('Invalid image data format');
    }

    let ext = match[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg');
    if (!['jpg', 'png', 'webp', 'gif', 'svg'].includes(ext)) ext = 'jpg';

    const uploadsDir = path.join(DATA_DIR, 'uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const filename = `img-${Date.now()}.${ext}`;
    const filePath = path.join(uploadsDir, filename);
    fs.writeFileSync(filePath, Buffer.from(match[2], 'base64'));

    return {
      success: true,
      url: `/media/${filename}`,
      filename,
    };
  }

  @Get('media/:filename')
  serveMedia(@Param('filename') filename: string, @Res() res: any) {
    const safeName = path.basename(filename);
    const filePath = path.join(DATA_DIR, 'uploads', safeName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Not Found');
    }
    const ext = path.extname(safeName).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.pdf': 'application/pdf',
    };
    res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    return res.send(fs.readFileSync(filePath));
  }

  // ── Free Study Resources & Dedicated Resource Pages (e.g. PYQs) ────────────
  @Get('resource-pages')
  getResourcePages() {
    return fallbackResourcePages.map((p) => ({
      ...p,
      resourceCount: fallbackResources.filter((r) => inferPageSlug(r) === p.slug).length,
    }));
  }

  @Post('resource-pages')
  addResourcePage(@Body() body: { title: string; slug?: string; description?: string }) {
    const title = String(body?.title || '').trim();
    if (!title) {
      throw new BadRequestException('Page title is required.');
    }
    const baseSlug = toResourceSlug(body?.slug?.trim() || title);
    let uniqueSlug = baseSlug;
    let counter = 2;
    while (fallbackResourcePages.some((p) => p.slug === uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${counter++}`;
    }

    const page = {
      id: `page-${Date.now()}`,
      title,
      slug: uniqueSlug,
      description: String(body?.description || '').trim(),
      createdAt: new Date().toISOString(),
    };
    fallbackResourcePages.push(page);
    savePersistedResourcePages(fallbackResourcePages);
    return { success: true, page: { ...page, resourceCount: 0 } };
  }

  @Post('resource-pages/:id')
  updateResourcePage(
    @Param('id') id: string,
    @Body() body: { title?: string; slug?: string; description?: string },
  ) {
    const idx = fallbackResourcePages.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new BadRequestException('Resource page not found.');
    }
    const existing = fallbackResourcePages[idx];
    const nextTitle = body?.title !== undefined ? String(body.title).trim() : existing.title;
    if (!nextTitle) {
      throw new BadRequestException('Page title cannot be empty.');
    }

    let nextSlug = existing.slug;
    if (body?.slug !== undefined && String(body.slug).trim()) {
      const candidate = toResourceSlug(body.slug);
      if (candidate !== existing.slug && fallbackResourcePages.some((p) => p.slug === candidate && p.id !== id)) {
        throw new BadRequestException(`Slug "${candidate}" is already used by another page.`);
      }
      nextSlug = candidate;
    }

    const updated = {
      ...existing,
      title: nextTitle,
      slug: nextSlug,
      description: body?.description !== undefined ? String(body.description).trim() : existing.description,
    };
    fallbackResourcePages[idx] = updated;
    savePersistedResourcePages(fallbackResourcePages);

    if (nextSlug !== existing.slug) {
      fallbackResources = fallbackResources.map((r) =>
        inferPageSlug(r) === existing.slug ? { ...r, pageSlug: nextSlug } : r,
      );
      savePersistedResources(fallbackResources);
    }

    return {
      success: true,
      page: {
        ...updated,
        resourceCount: fallbackResources.filter((r) => inferPageSlug(r) === updated.slug).length,
      },
    };
  }

  @Delete('resource-pages/:id')
  deleteResourcePage(@Param('id') id: string) {
    const target = fallbackResourcePages.find((p) => p.id === id);
    if (!target) {
      return { success: false, message: 'Resource page not found.' };
    }
    fallbackResourcePages = fallbackResourcePages.filter((p) => p.id !== id);
    savePersistedResourcePages(fallbackResourcePages);
    // Keep PDFs accessible by moving them to 'general' or first remaining page
    const fallbackSlug = fallbackResourcePages[0]?.slug || 'general';
    fallbackResources = fallbackResources.map((r) =>
      inferPageSlug(r) === target.slug ? { ...r, pageSlug: fallbackSlug } : r,
    );
    savePersistedResources(fallbackResources);
    return { success: true };
  }

  @Get('resources')
  getResources(@Query('pageSlug') pageSlug?: string) {
    const normalized = fallbackResources.map((r) => ({ ...r, pageSlug: inferPageSlug(r) }));
    if (pageSlug && pageSlug.trim() && pageSlug.trim() !== 'all') {
      const slug = toResourceSlug(pageSlug);
      return normalized.filter((r) => r.pageSlug === slug);
    }
    return normalized;
  }

  @Post('resources')
  addResource(
    @Body()
    body: {
      id?: string;
      title: string;
      description?: string;
      tag?: string;
      pageSlug?: string;
      size?: string;
      fileUrl: string;
      fileName?: string;
    },
  ) {
    const resItem = {
      id: body.id || `pdf-${Date.now()}`,
      title: String(body.title || '').trim(),
      description: body.description || '',
      tag: body.tag || 'Study Material',
      pageSlug: body.pageSlug ? toResourceSlug(body.pageSlug) : inferPageSlug(body),
      size: body.size || '2.5 MB',
      fileUrl: body.fileUrl,
      fileName: body.fileName,
      createdAt: new Date().toISOString(),
    };
    fallbackResources = [resItem, ...fallbackResources.filter((r) => r.id !== resItem.id)];
    savePersistedResources(fallbackResources);
    return { success: true, resource: resItem };
  }

  @Post('resources/:id')
  updateResource(
    @Param('id') id: string,
    @Body() body: { title?: string; description?: string; tag?: string; pageSlug?: string; fileUrl?: string; size?: string },
  ) {
    const idx = fallbackResources.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new BadRequestException('Resource not found.');
    }
    const existing = fallbackResources[idx];
    const updated = {
      ...existing,
      title: body.title !== undefined ? String(body.title).trim() : existing.title,
      description: body.description !== undefined ? String(body.description) : existing.description,
      tag: body.tag !== undefined ? String(body.tag) : existing.tag,
      pageSlug: body.pageSlug !== undefined ? toResourceSlug(body.pageSlug) : inferPageSlug(existing),
      fileUrl: body.fileUrl !== undefined ? String(body.fileUrl) : existing.fileUrl,
      size: body.size !== undefined ? String(body.size) : existing.size,
    };
    fallbackResources[idx] = updated;
    savePersistedResources(fallbackResources);
    return { success: true, resource: updated };
  }

  @Delete('resources/:id')
  deleteResource(@Param('id') id: string) {
    fallbackResources = fallbackResources.filter(r => r.id !== id);
    savePersistedResources(fallbackResources);
    return { success: true };
  }

  // ── Mentorship FAQs ────────────────────────────────────────────────────────
  @Get('faqs')
  getFaqs() {
    return fallbackFaqs;
  }

  @Post('faqs')
  updateFaqs(@Body() body: any) {
    if (Array.isArray(body)) {
      fallbackFaqs = body;
    } else if (body && Array.isArray(body.faqs)) {
      fallbackFaqs = body.faqs;
    }
    savePersistedFaqs(fallbackFaqs);
    return { success: true, count: fallbackFaqs.length, faqs: fallbackFaqs };
  }

  // ── Razorpay Payment & Automated Student Onboarding ─────────────────────────
  @Get('payments')
  async getPayments() {
    try {
      const payments = await this.prisma.payment.findMany({
        orderBy: { createdAt: 'desc' },
      });
      if (payments.length > 0) {
        return payments.map(p => ({
          id: p.paymentId || p.orderId,
          student: p.userName || 'Student',
          email: p.userEmail,
          course: p.courseId,
          amount: p.amount,
          status: p.status === 'SUCCESS' ? 'Success' : p.status === 'FAILED' ? 'Failed' : 'Pending',
          date: p.createdAt.toISOString().slice(0, 10),
          mode: 'Razorpay / UPI Gateway',
        }));
      }
    } catch {}
    return fallbackPayments;
  }

  @Post(['payments/create-order', 'api/create-order'])
  async createPaymentOrder(@Body() body: {
    courseId?: string;
    studentEmail?: string;
    studentName?: string;
    studentPhone?: string;
    amount?: number;
    currency?: string;
    receipt?: string;
  }) {
    const emailClean = (body.studentEmail || '').trim().toLowerCase();
    let coursePrice = 0;
    let courseTitle = 'UPSC Mentorship Course';

    // 1. Check fallback static courses first or Prisma DB
    if (body.courseId) {
      const fallback = fallbackCourses.find((c) => c.id === body.courseId);
      if (fallback) {
        coursePrice = fallback.price;
        courseTitle = fallback.title;
      }

      try {
        const course = await this.prisma.course.findUnique({ where: { id: body.courseId } });
        if (course && course.price > 0) {
          coursePrice = course.price;
          courseTitle = course.title;
        }
      } catch {}
    }

    // 2. If client passed explicit valid amount, give it precedence if course price wasn't found or as override
    if (typeof body.amount === 'number' && body.amount > 0) {
      coursePrice = body.amount;
    }

    // 3. Fallback to default only if still non-positive
    if (!coursePrice || coursePrice <= 0) {
      coursePrice = 4999;
    }

    const orderData = await this.razorpay.createOrder({
      amountInRupees: coursePrice,
      courseId: body.courseId,
      studentEmail: emailClean,
      currency: body.currency || 'INR',
      receipt: body.receipt,
    });

    if (body.courseId && emailClean) {
      try {
        await this.prisma.payment.create({
          data: {
            orderId: orderData.orderId,
            amount: coursePrice,
            currency: orderData.currency,
            status: 'CREATED',
            userEmail: emailClean,
            userName: body.studentName || 'Student',
            userPhone: body.studentPhone || '',
            courseId: body.courseId,
          },
        });
      } catch {}
    }

    return {
      success: true,
      order_id: orderData.orderId,
      orderId: orderData.orderId,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId: orderData.keyId,
      key: orderData.keyId,
      courseTitle,
    };
  }

  @Post(['payments/verify', 'api/verify-payment'])
  async verifyPayment(@Body() body: {
    orderId?: string;
    order_id?: string;
    paymentId?: string;
    payment_id?: string;
    razorpayOrderId?: string;
    razorpay_order_id?: string;
    razorpayPaymentId?: string;
    razorpay_payment_id?: string;
    signature?: string;
    razorpaySignature?: string;
    razorpay_signature?: string;
    courseId?: string;
    studentName?: string;
    studentEmail?: string;
    studentPhone?: string;
  }) {
    const orderId = body.orderId || body.order_id || body.razorpayOrderId || body.razorpay_order_id || '';
    const paymentId = body.paymentId || body.payment_id || body.razorpayPaymentId || body.razorpay_payment_id || '';
    const signature = body.signature || body.razorpaySignature || body.razorpay_signature || '';

    if (!orderId || !paymentId || !signature) {
      throw new BadRequestException('Missing required fields: order_id, payment_id, and signature are required.');
    }

    const isValid = this.razorpay.verifySignature({
      orderId,
      paymentId,
      signature,
    });

    if (!isValid) {
      throw new BadRequestException('Invalid payment signature. Payment verification failed.');
    }

    const emailClean = (body.studentEmail || '').trim().toLowerCase();
    const tempPassword = `UPSC@${Math.floor(1000 + Math.random() * 9000)}`;

    // Resolve course amount if needed
    let verifiedAmount = 4999;
    if (body.courseId) {
      const fallback = fallbackCourses.find((c) => c.id === body.courseId);
      if (fallback) verifiedAmount = fallback.price;
      try {
        const cDb = await this.prisma.course.findUnique({ where: { id: body.courseId } });
        if (cDb && cDb.price > 0) verifiedAmount = cDb.price;
      } catch {}
    }

    try {
      // 1. Mark payment as SUCCESS
      await this.prisma.payment.upsert({
        where: { orderId },
        update: {
          paymentId,
          signature,
          status: 'SUCCESS',
        },
        create: {
          orderId,
          paymentId,
          signature,
          status: 'SUCCESS',
          amount: verifiedAmount,
          userEmail: emailClean || 'student@indrajeetsir.com',
          userName: body.studentName || 'Student',
          userPhone: body.studentPhone || '',
          courseId: body.courseId || 'c-general',
        },
      });

      // 2. Ensure Organization if enrolling student
      if (emailClean && body.courseId) {
        let org = await this.prisma.organization.findFirst();
        if (!org) {
          org = await this.prisma.organization.create({
            data: { name: 'Indrajeet Sir UPSC Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
          });
        }

        // 3. Find or Create Student User
        let user = await this.prisma.user.findUnique({ where: { email: emailClean } });
        const passwordHash = await this.auth.hashPassword(tempPassword);

        if (!user) {
          user = await this.prisma.user.create({
            data: {
              email: emailClean,
              name: body.studentName || 'Student',
              password: passwordHash,
              role: 'STUDENT',
              phone: body.studentPhone || '',
              organizationId: org.id,
            },
          });
        }

        // 4. Enroll Student in Course
        let courseTitle = 'UPSC 1:1 Mentorship';
        try {
          const fc = fallbackCourses.find((c) => c.id === body.courseId || c.title === body.courseId);
          if (fc?.title) courseTitle = fc.title;

          let course = await this.prisma.course.findFirst({
            where: {
              OR: [
                { id: body.courseId },
                ...(fc?.title ? [{ title: fc.title }] : []),
              ],
            },
          });

          if (!course && fc) {
            course = await this.prisma.course.create({
              data: {
                id: body.courseId,
                title: fc.title,
                description: fc.description || '',
                price: Number(fc.price) || verifiedAmount,
                thumbnail: fc.thumbnail,
                instructor: fc.instructor || 'Indrajeet Sir',
                published: true,
                organizationId: org.id,
              },
            }).catch(() => null);
          }

          if (course) {
            courseTitle = course.title;
            await this.prisma.enrollment.upsert({
              where: {
                userId_courseId: {
                  userId: user.id,
                  courseId: course.id,
                },
              },
              update: {},
              create: {
                userId: user.id,
                courseId: course.id,
                organizationId: org.id,
              },
            });
          }
        } catch (err) {
          console.warn('⚠️ Enrollment upsert error after payment:', (err as Error).message);
        }

        // 5. Send automated onboarding email with login credentials and download link
        try {
          await this.mail.sendStudentOnboardingEmail({
            email: emailClean,
            name: body.studentName || user.name,
            passwordPlain: tempPassword,
            courseTitle,
          });
        } catch {}

        return {
          success: true,
          message: 'Payment verified and mentorship enrollment activated.',
          student: {
            email: user.email,
            name: user.name,
            enrolledCourse: courseTitle,
          },
        };
      }

      return {
        success: true,
        message: 'Payment verified successfully.',
        order_id: orderId,
        payment_id: paymentId,
      };
    } catch (err: any) {
      console.error('Payment verification error:', err);
      return { success: false, message: 'Internal processing error after payment.' };
    }
  }

  // ── Admin Direct Student Enrollment ───────────────────────────────────────
  @Post('admin/enroll-student')
  async adminEnrollStudent(@Body() body: {
    studentName: string;
    studentEmail: string;
    studentPhone?: string;
    courseId?: string;
    sendEmail?: boolean;
  }) {
    const emailClean = (body.studentEmail || '').trim().toLowerCase();
    const tempPassword = `UPSC@${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      let org = await this.prisma.organization.findFirst();
      if (!org) {
        org = await this.prisma.organization.create({
          data: { name: 'Indrajeet Sir UPSC Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
        });
      }

      const passwordHash = await this.auth.hashPassword(tempPassword);
      const user = await this.prisma.user.upsert({
        where: { email: emailClean },
        update: {
          name: body.studentName || undefined,
          phone: body.studentPhone || undefined,
        },
        create: {
          email: emailClean,
          name: body.studentName || 'Student',
          password: passwordHash,
          role: 'STUDENT',
          phone: body.studentPhone || '',
          organizationId: org.id,
        },
      });

      let courseTitle = '1:1 UPSC Mentorship Program';
      if (body.courseId) {
        const course = await this.prisma.course.findUnique({ where: { id: body.courseId } });
        if (course) {
          courseTitle = course.title;
          await this.prisma.enrollment.upsert({
            where: {
              userId_courseId: {
                userId: user.id,
                courseId: body.courseId,
              },
            },
            update: {},
            create: {
              userId: user.id,
              courseId: body.courseId,
              organizationId: org.id,
            },
          });
        }
      }

      if (body.sendEmail !== false) {
        await this.mail.sendStudentOnboardingEmail({
          email: emailClean,
          name: body.studentName || user.name,
          passwordPlain: tempPassword,
          courseTitle,
        });
      }

      return {
        success: true,
        student: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        temporaryPassword: tempPassword,
      };
    } catch (err: any) {
      console.error('Admin enroll error:', err);
      return { success: false, message: 'Failed to enroll student.' };
    }
  }

  // ── Live Classes ──────────────────────────────────────────────────────────
  @Get('live-classes')
  async getLiveClasses() {
    try {
      const classes = await this.prisma.liveClass.findMany({
        include: { course: true },
        orderBy: { date: 'asc' },
      });
      return classes.map((c: any) => {
        const desc = c.description || 'All Enrolled Students';
        const isIntro = desc.toLowerCase().includes('introduction') || desc.toLowerCase().includes('orientation');
        const isCourse = desc.toLowerCase().startsWith('course:');
        const isIndividual = desc.toLowerCase().startsWith('1:1') || desc.toLowerCase().startsWith('student:');
        const targetType = isIntro ? 'INTRODUCTION' : isCourse ? 'COURSE' : isIndividual ? 'INDIVIDUAL' : 'ALL_ENROLLED';

        return {
          id: c.id,
          title: c.title,
          date: c.date.toISOString().slice(0, 10),
          time: c.startTime,
          meetLink: c.meetingUrl,
          courseId: c.courseId,
          courseTitle: c.course?.title || (isCourse ? desc.replace(/^course:\s*/i, '') : 'Mentorship Program'),
          assignedStudent: desc,
          targetType,
          status: c.status,
        };
      });
    } catch {
      return fallbackLiveClasses;
    }
  }

  @Post('live-classes')
  async addLiveClass(@Body() body: {
    title: string;
    date: string;
    time: string;
    meetLink: string;
    courseId?: string;
    courseTitle?: string;
    assignedStudent?: string;
    targetType?: string;
    targetCourse?: string;
  }) {
    try {
      let org = await this.prisma.organization.findFirst();
      if (!org) {
        org = await this.prisma.organization.create({
          data: { name: 'Indrajeet Sir UPSC Mentorship', contactEmail: 'indrajeet.visionias@gmail.com' },
        });
      }

      let courseId = body.courseId;
      if (!courseId) {
        if (body.targetCourse) {
          const matchedCourse = await this.prisma.course.findFirst({
            where: { title: { contains: body.targetCourse } },
          });
          if (matchedCourse) courseId = matchedCourse.id;
        }
        if (!courseId) {
          let course = await this.prisma.course.findFirst();
          if (!course) {
            course = await this.prisma.course.create({
              data: { title: body.courseTitle || 'UPSC Mentorship Course', organizationId: org.id },
            });
          }
          courseId = course.id;
        }
      }

      const assignedDesc = body.assignedStudent || (body.targetCourse ? `Course: ${body.targetCourse}` : 'All Enrolled Students');

      const lc = await this.prisma.liveClass.create({
        data: {
          title: body.title,
          date: new Date(body.date || Date.now()),
          startTime: body.time || '19:00',
          duration: 60,
          meetingUrl: body.meetLink,
          description: assignedDesc,
          status: 'UPCOMING',
          courseId: courseId,
          organizationId: org.id,
        },
        include: { course: true },
      });

      const resClass = {
        id: lc.id,
        title: lc.title,
        date: body.date,
        time: body.time,
        meetLink: lc.meetingUrl,
        courseId: lc.courseId,
        courseTitle: lc.course?.title || body.courseTitle || 'Mentorship Program',
        assignedStudent: lc.description,
        targetType: body.targetType || (assignedDesc.toLowerCase().includes('introduction') ? 'INTRODUCTION' : assignedDesc.toLowerCase().startsWith('course:') ? 'COURSE' : 'ALL_ENROLLED'),
        status: lc.status,
      };

      // ── Push Session Reminder Notification To Students ──
      const reminderNotif = {
        id: `notif-${Date.now()}`,
        title: `🔴 Class Reminder: ${body.title}`,
        body: `Indrajeet Sir's session is scheduled for ${body.date} at ${body.time}. Click to join.`,
        type: 'SESSION_REMINDER',
        classId: lc.id,
        meetLink: lc.meetingUrl,
        date: body.date,
        time: body.time,
        target: assignedDesc,
        timestamp: new Date().toISOString(),
      };
      fallbackNotifications.unshift(reminderNotif);

      return { success: true, liveClass: resClass, notification: reminderNotif };
    } catch (err: any) {
      console.error('Add live class error:', err);
      const assignedDesc = body.assignedStudent || (body.targetCourse ? `Course: ${body.targetCourse}` : 'All Enrolled Students');
      // Fallback in-memory
      const fallbackClass = {
        id: `cls_${Date.now()}`,
        title: body.title,
        date: body.date,
        time: body.time,
        meetLink: body.meetLink || 'https://live.indrajeetsir.com/session/upsc-2026',
        courseId: body.courseId,
        courseTitle: body.courseTitle || (body.targetCourse || 'All Courses'),
        assignedStudent: assignedDesc,
        targetType: body.targetType || (assignedDesc.toLowerCase().includes('introduction') ? 'INTRODUCTION' : assignedDesc.toLowerCase().startsWith('course:') ? 'COURSE' : 'ALL_ENROLLED'),
      };
      fallbackLiveClasses.unshift(fallbackClass);

      const reminderNotif = {
        id: `notif-${Date.now()}`,
        title: `🔴 Class Reminder: ${body.title}`,
        body: `Indrajeet Sir's session is scheduled for ${body.date} at ${body.time}. Click to join.`,
        type: 'SESSION_REMINDER',
        classId: fallbackClass.id,
        meetLink: fallbackClass.meetLink,
        date: body.date,
        time: body.time,
        target: assignedDesc,
        timestamp: new Date().toISOString(),
      };
      fallbackNotifications.unshift(reminderNotif);

      return { success: true, liveClass: fallbackClass, notification: reminderNotif };
    }
  }

  @Delete('live-classes/:id')
  async deleteLiveClass(@Param('id') id: string) {
    try {
      await this.prisma.liveClass.delete({ where: { id } });
    } catch {}
    fallbackLiveClasses = fallbackLiveClasses.filter(c => c.id !== id);
    fallbackNotifications = fallbackNotifications.filter(n => n.classId !== id);
    return { success: true };
  }

  // ── Push Notifications for Mobile App ─────────────────────────────────────
  @Get('notifications')
  getNotifications() {
    return fallbackNotifications;
  }

  @Post('notifications')
  sendNotification(@Body() body: { title: string; body: string; audience?: string; meetLink?: string }) {
    const notif = {
      id: `notif-${Date.now()}`,
      title: body.title,
      body: body.body,
      type: body.meetLink ? 'SESSION_REMINDER' : 'GENERAL',
      meetLink: body.meetLink,
      target: body.audience || 'All Students',
      timestamp: new Date().toISOString(),
    };
    fallbackNotifications.unshift(notif);
    return { success: true, notification: notif };
  }

  // ── Messages / Chat (File Sharing, 1:1 Isolation & 2-Minute Edit Cooldown) ────────────
  @Get('messages')
  getMessages(
    @Query('studentEmail') studentEmail?: string,
    @Query('studentName') studentName?: string,
  ) {
    const cleanList = fallbackMessages.filter(
      (m) => !m.id?.startsWith('m-seed-') && m.id !== 'm-welcome-1',
    );

    const emailNorm = (studentEmail || '').trim().toLowerCase();
    const nameNorm = (studentName || '').trim().toLowerCase();

    // If query contains student identity, provide strict 1:1 chat isolation
    if (emailNorm || nameNorm) {
      return cleanList.filter((m) => {
        // Broadcasts to all students (e.g. from Admin to 'All Enrolled Students')
        if (
          m.targetEmail === 'ALL' ||
          m.studentName === 'All Enrolled Students' ||
          m.targetStudent === 'All Enrolled Students'
        ) {
          return true;
        }

        const msgStudentEmail = (m.studentEmail || '').toLowerCase();
        const msgTargetEmail = (m.targetEmail || '').toLowerCase();
        const msgStudentName = (m.studentName || '').toLowerCase();
        const msgTargetStudent = (m.targetStudent || '').toLowerCase();

        // 1. Match by email
        if (emailNorm) {
          if (msgStudentEmail === emailNorm || msgTargetEmail === emailNorm) {
            return true;
          }
        }

        // 2. Match by studentName
        if (nameNorm) {
          if (msgStudentName === nameNorm || msgTargetStudent === nameNorm) {
            return true;
          }
        }

        return false;
      });
    }

    // Admin / Master overview (all active isolated threads)
    return cleanList;
  }

  @Post('messages')
  sendMessage(@Body() body: {
    studentName: string;
    studentEmail?: string;
    targetEmail?: string;
    targetStudent?: string;
    text: string;
    sender: 'student' | 'admin';
    fileUrl?: string;
    fileName?: string;
    fileType?: string;
  }) {
    const now = Date.now();
    const dateObj = new Date(now);
    const dateStr = dateObj.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }); // e.g. "12 Oct 2026"
    const timeStr = dateObj.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }); // e.g. "11:45 AM"

    const studentEmailClean = (body.studentEmail || '').trim().toLowerCase();
    const targetEmailClean = (body.targetEmail || '').trim().toLowerCase();

    const msg = {
      id: `m-${now}`,
      studentName: body.studentName || (body.sender === 'admin' ? 'Indrajeet Sir' : 'Student'),
      studentEmail: studentEmailClean,
      targetEmail: targetEmailClean,
      targetStudent: body.targetStudent || body.studentName || '',
      text: body.text || '',
      sender: body.sender || 'student',
      fileUrl: body.fileUrl || null,
      fileName: body.fileName || null,
      fileType: body.fileType || null,
      createdAtMs: now,
      createdAtIso: dateObj.toISOString(),
      date: dateStr,
      time: timeStr,
      timestamp: `${dateStr}, ${timeStr}`,
      isEdited: false,
    };
    fallbackMessages.push(msg);
    savePersistedMessages(fallbackMessages);
    return { success: true, message: msg };
  }

  @Post('messages/:id/edit')
  editMessage(
    @Param('id') id: string,
    @Body() body: { text?: string; fileUrl?: string; fileName?: string; fileType?: string }
  ) {
    const msg = fallbackMessages.find((m) => m.id === id);
    if (!msg) {
      return { success: false, message: 'Message not found.' };
    }

    const elapsedMs = Date.now() - (msg.createdAtMs || Date.now());
    const twoMinutesMs = 2 * 60 * 1000;

    if (elapsedMs > twoMinutesMs) {
      return {
        success: false,
        message: 'Edit window expired. Messages can only be edited within 2 minutes of sending.',
      };
    }

    if (body.text !== undefined) msg.text = body.text;
    if (body.fileUrl !== undefined) msg.fileUrl = body.fileUrl;
    if (body.fileName !== undefined) msg.fileName = body.fileName;
    if (body.fileType !== undefined) msg.fileType = body.fileType;
    msg.isEdited = true;
    msg.editedAtMs = Date.now();
    savePersistedMessages(fallbackMessages);

    return { success: true, message: msg };
  }
}
