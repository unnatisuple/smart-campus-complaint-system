import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import prisma from '../db';

const router = Router();

// GET /api/notifications
router.get('/', authenticate, async (req: Request, res: Response) => {
  const user = req.user!;
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: user.userId },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = notifications.map(n => ({
      id: n.id,
      userId: n.userId,
      type: n.type,
      title: n.title,
      message: n.message,
      read: n.read,
      complaintId: n.complaintId || undefined,
      createdAt: n.createdAt.toISOString(),
    }));

    res.json({
      success: true,
      data: formatted
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch notifications', message: err.message });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', authenticate, async (req: Request, res: Response) => {
  const user = req.user!;
  try {
    const notification = await prisma.notification.findFirst({
      where: { id: req.params.id, userId: user.userId }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    await prisma.notification.update({
      where: { id: notification.id },
      data: { read: true }
    });

    res.json({ success: true, message: 'Notification marked as read' });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to update notification', message: err.message });
  }
});

export default router;
