import { Router, Request, Response } from 'express';
import { authenticate, isStudent, isStaffOrAdmin } from '../middleware/auth';
import prisma from '../db';

const router = Router();

const mapComplaint = (c: any) => ({
  id: c.id,
  complaintNo: c.complaintNo,
  studentId: c.studentId,
  studentName: c.student?.user?.name || 'Unknown',
  studentEnrollment: c.student?.enrollmentNo || 'N/A',
  studentEmail: c.student?.user?.email || '',
  title: c.title,
  description: c.description,
  categoryId: c.categoryId,
  categoryName: c.category?.name || 'Others',
  categoryIcon: c.category?.icon || '📋',
  priority: c.priority,
  status: c.status,
  building: c.building,
  floor: c.floor,
  roomNumber: c.roomNumber,
  locationNotes: c.locationNotes || '',
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
  resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : undefined,
  assignment: c.assignment ? {
    id: c.assignment.id,
    complaintId: c.assignment.complaintId,
    staffId: c.assignment.staffId,
    staffName: c.assignment.staff?.user?.name || 'Unknown',
    staffEmail: c.assignment.staff?.user?.email || '',
    assignedBy: c.assignment.assignedBy,
    assignedAt: c.assignment.assignedAt.toISOString(),
    notes: c.assignment.notes || '',
  } : undefined,
  updates: (c.updates || []).map((u: any) => ({
    id: u.id,
    complaintId: u.complaintId,
    updatedBy: u.updatedById,
    updatedByName: u.updatedBy?.name || 'System',
    updatedByRole: u.updatedBy?.role || 'admin',
    oldStatus: u.oldStatus,
    newStatus: u.newStatus,
    remarks: u.remarks,
    createdAt: u.createdAt.toISOString(),
  })),
});

// GET /api/complaints
router.get('/', authenticate, async (req: Request, res: Response) => {
  const user = req.user;

  try {
    let complaints: any[] = [];

    const includeBlock = {
      student: { include: { user: true } },
      category: true,
      assignment: { include: { staff: { include: { user: true } } } },
      updates: { include: { updatedBy: true } },
    };

    if (user?.role === 'student') {
      const student = await prisma.student.findUnique({ where: { userId: user.userId } });
      if (!student) return res.json({ success: true, data: [] });
      complaints = await prisma.complaint.findMany({
        where: { studentId: student.id },
        include: includeBlock,
        orderBy: { createdAt: 'desc' },
      });
    } else if (user?.role === 'staff') {
      const staff = await prisma.staff.findUnique({ where: { userId: user.userId } });
      if (!staff) return res.json({ success: true, data: [] });
      complaints = await prisma.complaint.findMany({
        where: { assignment: { staffId: staff.id } },
        include: includeBlock,
        orderBy: { createdAt: 'desc' },
      });
    } else {
      complaints = await prisma.complaint.findMany({
        include: includeBlock,
        orderBy: { createdAt: 'desc' },
      });
    }

    res.json({ success: true, data: complaints.map(mapComplaint) });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch complaints', message: err.message });
  }
});

// GET /api/complaints/:id
router.get('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      include: {
        student: { include: { user: true } },
        category: true,
        assignment: { include: { staff: { include: { user: true } } } },
        updates: { include: { updatedBy: true } },
      },
    });

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    res.json({ success: true, data: mapComplaint(complaint) });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch complaint', message: err.message });
  }
});

// POST /api/complaints
router.post('/', authenticate, isStudent, async (req: Request, res: Response) => {
  const { title, description, categoryId, priority, building, floor, roomNumber, locationNotes } = req.body;
  const user = req.user!;

  try {
    const student = await prisma.student.findUnique({ where: { userId: user.userId } });
    if (!student) {
      return res.status(404).json({ error: 'Student profile not found' });
    }

    const complaintCount = await prisma.complaint.count();
    const complaintNo = `CMP-2026-${String(complaintCount + 1).padStart(4, '0')}`;

    const newComplaint = await prisma.complaint.create({
      data: {
        complaintNo,
        studentId: student.id,
        title,
        description,
        categoryId,
        priority: priority || 'medium',
        status: 'pending',
        building,
        floor,
        roomNumber,
        locationNotes,
      },
      include: {
        student: { include: { user: true } },
        category: true,
        assignment: { include: { staff: { include: { user: true } } } },
        updates: { include: { updatedBy: true } },
      },
    });

    // Create a notification for the student
    await prisma.notification.create({
      data: {
        userId: user.userId,
        type: 'complaint_submitted',
        title: 'Complaint Submitted',
        message: `Your complaint ${complaintNo} has been submitted successfully.`,
        complaintId: newComplaint.id,
      },
    });

    res.status(201).json({ success: true, data: mapComplaint(newComplaint) });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to create complaint', message: err.message });
  }
});

// PUT /api/complaints/:id/status
router.put('/:id/status', authenticate, isStaffOrAdmin, async (req: Request, res: Response) => {
  const { status, remarks } = req.body;
  const user = req.user!;

  try {
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      include: { student: true },
    });

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    const oldStatus = complaint.status;

    const updatedComplaint = await prisma.complaint.update({
      where: { id: req.params.id },
      data: {
        status,
        resolvedAt: status === 'resolved' ? new Date() : complaint.resolvedAt,
        updates: {
          create: {
            oldStatus,
            newStatus: status,
            remarks: remarks || 'Status updated',
            updatedById: user.userId,
          },
        },
      },
      include: {
        student: { include: { user: true } },
        category: true,
        assignment: { include: { staff: { include: { user: true } } } },
        updates: { include: { updatedBy: true } },
      },
    });

    // Notify the student
    await prisma.notification.create({
      data: {
        userId: complaint.student.userId,
        type: status === 'resolved' ? 'complaint_resolved' : 'status_updated',
        title: status === 'resolved' ? 'Complaint Resolved! 🎉' : 'Status Updated',
        message: `Your complaint ${complaint.complaintNo} status is now: ${status.replace('_', ' ')}.`,
        complaintId: complaint.id,
      },
    });

    res.json({ success: true, data: mapComplaint(updatedComplaint) });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update status', message: err.message });
  }
});

// PUT /api/complaints/:id/assign
router.put('/:id/assign', authenticate, isStaffOrAdmin, async (req: Request, res: Response) => {
  const { staffId, notes } = req.body;
  const user = req.user!;

  try {
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      include: { student: true, assignment: true },
    });

    if (!complaint) {
      return res.status(404).json({ error: 'Complaint not found' });
    }

    const staff = await prisma.staff.findUnique({
      where: { id: staffId },
      include: { user: true },
    });

    if (!staff) {
      return res.status(404).json({ error: 'Staff member not found' });
    }

    // Update complaint status and handle assignment
    await prisma.$transaction(async (tx) => {
      // If there's an existing assignment, delete it first or update it
      if (complaint.assignment) {
        await tx.assignment.delete({ where: { complaintId: complaint.id } });
      }

      await tx.assignment.create({
        data: {
          complaintId: complaint.id,
          staffId: staff.id,
          assignedBy: user.userId,
          notes: notes || '',
        },
      });

      await tx.complaint.update({
        where: { id: complaint.id },
        data: { status: 'assigned' },
      });

      // Update staff counts
      await tx.staff.update({
        where: { id: staff.id },
        data: { assignedCount: { increment: 1 } },
      });
      if (complaint.assignment) {
        await tx.staff.update({
          where: { id: complaint.assignment.staffId },
          data: { assignedCount: { decrement: 1 } },
        });
      }
    });

    const updated = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      include: {
        student: { include: { user: true } },
        category: true,
        assignment: { include: { staff: { include: { user: true } } } },
        updates: { include: { updatedBy: true } },
      },
    });

    // Notify student
    await prisma.notification.create({
      data: {
        userId: complaint.student.userId,
        type: 'complaint_assigned',
        title: 'Complaint Assigned',
        message: `Your complaint ${complaint.complaintNo} has been assigned to ${staff.user.name}`,
        complaintId: complaint.id,
      },
    });

    // Notify staff member
    await prisma.notification.create({
      data: {
        userId: staff.userId,
        type: 'new_complaint',
        title: 'New Task Assigned',
        message: `You have been assigned a new complaint: ${complaint.complaintNo}`,
        complaintId: complaint.id,
      },
    });

    res.json({ success: true, data: mapComplaint(updated) });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to assign staff', message: err.message });
  }
});

export default router;
