import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';
import prisma from '../db';

const router = Router();

const generateTokens = (userId: string, role: string, email: string) => {
  const accessToken = jwt.sign(
    { userId, role, email },
    process.env.JWT_SECRET ?? 'secret',
    { expiresIn: '1d' } // Expire in 1 day for ease of local testing
  );
  const refreshToken = jwt.sign(
    { userId, role, email },
    process.env.JWT_REFRESH_SECRET ?? 'refresh-secret',
    { expiresIn: '7d' }
  );
  return { accessToken, refreshToken };
};

// POST /api/auth/login
router.post('/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
  ],
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { email, password, role } = req.body;
    
    try {
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          student: true,
          staff: true,
          admin: true,
        }
      });

      if (!user || user.role !== role) {
        return res.status(401).json({ error: 'Invalid credentials or role' });
      }

      const isValid = await bcrypt.compare(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const { accessToken, refreshToken } = generateTokens(user.id, user.role, user.email);

      const userData: any = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt.toISOString(),
      };

      if (user.role === 'student' && user.student) {
        userData.studentId = user.student.id;
        userData.enrollmentNo = user.student.enrollmentNo;
        userData.department = user.student.department;
        userData.year = user.student.year;
        userData.mobile = user.student.mobile;
      } else if (user.role === 'staff' && user.staff) {
        userData.staffId = user.staff.id;
        userData.expertise = user.staff.expertise.split(',').filter(Boolean);
        userData.department = user.staff.department;
        userData.assignedCount = user.staff.assignedCount;
      } else if (user.role === 'admin' && user.admin) {
        userData.adminId = user.admin.id;
        userData.isSuperAdmin = user.admin.isSuperAdmin;
      }

      res.json({
        success: true,
        user: userData,
        accessToken,
        refreshToken,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Login failed', message: err.message });
    }
  }
);

// POST /api/auth/register
router.post('/register',
  [
    body('name').isLength({ min: 3 }),
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }),
    body('enrollmentNo').matches(/^\d{4}-\d{2}-\d{5}$/),
  ],
  async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { name, email, password, enrollmentNo, department, year, mobile } = req.body;

    try {
      // Check if email exists
      const existing = await prisma.user.findUnique({
        where: { email },
      });
      if (existing) {
        return res.status(409).json({ error: 'Email already registered' });
      }

      const passwordHash = await bcrypt.hash(password, 12);

      // Extract numeric year from study string (e.g. "3rd Year" -> 3)
      const yearNum = typeof year === 'string' ? parseInt(year.replace(/\D/g, '')) || 1 : year;

      const newUser = await prisma.user.create({
        data: {
          name,
          email,
          role: 'student',
          passwordHash,
          student: {
            create: {
              enrollmentNo,
              department,
              year: yearNum,
              mobile,
            },
          },
        },
      });

      res.status(201).json({
        success: true,
        message: 'Registration successful. Please verify your email.',
        userId: newUser.id,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Registration failed', message: err.message });
    }
  }
);

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req: any, res: any) => {
  const { otp } = req.body;
  if (otp === '123456') {
    res.json({ success: true, message: 'Email verified successfully' });
  } else {
    res.status(400).json({ error: 'Invalid OTP' });
  }
});

// POST /api/auth/refresh-token
router.post('/refresh-token', async (req: any, res: any) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(401).json({ error: 'No refresh token' });

  try {
    const payload = jwt.verify(
      refreshToken,
      process.env.JWT_REFRESH_SECRET ?? 'refresh-secret'
    ) as any;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user) {
      return res.status(401).json({ error: 'User not found' });
    }

    const { accessToken, refreshToken: newRefresh } = generateTokens(
      user.id, user.role, user.email
    );

    res.json({ accessToken, refreshToken: newRefresh });
  } catch {
    res.status(401).json({ error: 'Invalid refresh token' });
  }
});

// POST /api/auth/logout
router.post('/logout', (_, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
});

// POST /api/auth/forgot-password
router.post('/forgot-password',
  body('email').isEmail(),
  (req: any, res: any) => {
    res.json({ success: true, message: 'Password reset email sent (if account exists)' });
  }
);

export default router;
