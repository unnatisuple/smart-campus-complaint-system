import { Router, Request, Response } from 'express';
import { authenticate, isAdmin } from '../middleware/auth';
import prisma from '../db';

const router = Router();

// GET /api/admin/overview
router.get('/overview', authenticate, isAdmin, async (req: Request, res: Response) => {
  try {
    const totalUsers = await prisma.user.count();
    const totalStudents = await prisma.student.count();
    const totalStaff = await prisma.staff.count();
    const totalComplaints = await prisma.complaint.count();
    const activeComplaints = await prisma.complaint.count({
      where: {
        status: { in: ['pending', 'assigned', 'in_progress'] }
      }
    });

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const resolvedToday = await prisma.complaint.count({
      where: {
        status: 'resolved',
        resolvedAt: { gte: startOfToday }
      }
    });

    res.json({
      success: true,
      data: {
        totalUsers,
        totalStudents,
        totalStaff,
        totalComplaints,
        activeComplaints,
        resolvedToday,
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to calculate overview metrics', message: err.message });
  }
});

// GET /api/admin/staff
router.get('/staff', authenticate, isAdmin, async (req: Request, res: Response) => {
  try {
    const staff = await prisma.staff.findMany({
      include: { user: true }
    });

    const formatted = staff.map(s => ({
      id: s.id,
      name: s.user.name,
      email: s.user.email,
      expertise: s.expertise.split(',').filter(Boolean),
      assignedCount: s.assignedCount,
    }));

    res.json({
      success: true,
      data: formatted
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch staff list', message: err.message });
  }
});

// GET /api/admin/students
router.get('/students', authenticate, isAdmin, async (req: Request, res: Response) => {
  try {
    const students = await prisma.student.findMany({
      include: { user: true }
    });

    const formatted = students.map(s => ({
      id: s.id,
      name: s.user.name,
      email: s.user.email,
      enrollmentNo: s.enrollmentNo,
      department: s.department,
      year: s.year,
      mobile: s.mobile,
    }));

    res.json({
      success: true,
      data: formatted
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch student list', message: err.message });
  }
});

export default router;
