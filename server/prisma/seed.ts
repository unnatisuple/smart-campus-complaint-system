import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Start seeding...');

  // Clean DB
  await prisma.activityLog.deleteMany();
  await prisma.feedback.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.complaintUpdate.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.complaintMedia.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.category.deleteMany();
  await prisma.department.deleteMany();
  await prisma.student.deleteMany();
  await prisma.staff.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.user.deleteMany();

  // Create Departments
  const departments = ['CSE', 'ECE', 'ME', 'CE', 'EE', 'IT', 'CIVIL', 'CHEM'];
  for (const dept of departments) {
    await prisma.department.create({
      data: {
        name: dept,
        code: dept,
      },
    });
  }

  // Create Categories
  const categories = [
    { id: 'c1', name: 'Electrical', icon: '⚡', description: 'Power, lighting, wiring issues', color: '#FBBF24' },
    { id: 'c2', name: 'Plumbing', icon: '🔧', description: 'Water, drainage, tap issues', color: '#06B6D4' },
    { id: 'c3', name: 'Civil / Structure', icon: '🏗️', description: 'Walls, floors, ceilings', color: '#94A3B8' },
    { id: 'c4', name: 'Cleaning', icon: '🧹', description: 'Cleanliness, hygiene, waste', color: '#10B981' },
    { id: 'c5', name: 'IT / Network', icon: '🌐', description: 'WiFi, computers, servers', color: '#2563EB' },
    { id: 'c6', name: 'Lab Equipment', icon: '🔬', description: 'Lab tools, machines, instruments', color: '#7C3AED' },
    { id: 'c7', name: 'Furniture', icon: '🪑', description: 'Chairs, tables, storage', color: '#F59E0B' },
    { id: 'c8', name: 'Security', icon: '🔒', description: 'CCTV, locks, access control', color: '#EF4444' },
    { id: 'c9', name: 'AC / Ventilation', icon: '❄️', description: 'Air conditioning, fans', color: '#67E8F9' },
    { id: 'c10', name: 'Others', icon: '📋', description: 'Any other campus issue', color: '#6366F1' },
  ];
  for (const cat of categories) {
    await prisma.category.create({ data: cat });
  }

  const studentPwd = await bcrypt.hash('Student@123', 12);
  const staffPwd = await bcrypt.hash('Staff@123', 12);
  const adminPwd = await bcrypt.hash('Admin@123', 12);

  // 1. Create Student User (Arjun Sharma)
  const userStudent1 = await prisma.user.create({
    data: {
      id: 's1',
      name: 'Arjun Sharma',
      email: 'student@campus.edu',
      passwordHash: studentPwd,
      role: 'student',
      student: {
        create: {
          id: 'student_s1',
          enrollmentNo: '2021-01-12345',
          department: 'CSE',
          year: 3,
          mobile: '9876543210',
        },
      },
    },
  });

  // 2. Create Student User (Priya Patel)
  const userStudent2 = await prisma.user.create({
    data: {
      id: 's2',
      name: 'Priya Patel',
      email: 'priya@campus.edu',
      passwordHash: studentPwd,
      role: 'student',
      student: {
        create: {
          id: 'student_s2',
          enrollmentNo: '2022-02-23456',
          department: 'ECE',
          year: 2,
          mobile: '9876543211',
        },
      },
    },
  });

  // 3. Create Staff User (Rajesh Kumar)
  const userStaff1 = await prisma.user.create({
    data: {
      id: 'st1',
      name: 'Rajesh Kumar',
      email: 'staff@campus.edu',
      passwordHash: staffPwd,
      role: 'staff',
      staff: {
        create: {
          id: 'staff_st1',
          expertise: 'Electrical,AC / Ventilation',
          department: 'Maintenance',
          assignedCount: 0,
        },
      },
    },
  });

  // 4. Create Staff User (Amit Gupta)
  const userStaff2 = await prisma.user.create({
    data: {
      id: 'st2',
      name: 'Amit Gupta',
      email: 'amit@campus.edu',
      passwordHash: staffPwd,
      role: 'staff',
      staff: {
        create: {
          id: 'staff_st2',
          expertise: 'IT / Network,Lab Equipment',
          department: 'IT',
          assignedCount: 0,
        },
      },
    },
  });

  // 5. Create Admin User (Dr. Anand Verma)
  const userAdmin = await prisma.user.create({
    data: {
      id: 'admin1',
      name: 'Dr. Anand Verma',
      email: 'admin@campus.edu',
      passwordHash: adminPwd,
      role: 'admin',
      admin: {
        create: {
          isSuperAdmin: true,
        },
      },
    },
  });

  // Create some default complaints
  await prisma.complaint.create({
    data: {
      id: 'cmp1',
      complaintNo: 'CMP-2024-0001',
      studentId: 'student_s1', // Arjun Student ID
      title: 'Faulty electrical wiring in Lab 3',
      description: 'There are exposed electrical wires near the workstations in Lab 3 that pose a serious safety hazard. Students have been getting mild shocks. Immediate attention required.',
      categoryId: 'c1', // Electrical
      priority: 'critical',
      status: 'pending',
      building: 'Block A',
      floor: '2',
      roomNumber: 'Lab 3',
      locationNotes: 'Near window-side workstations',
    },
  });

  await prisma.complaint.create({
    data: {
      id: 'cmp2',
      complaintNo: 'CMP-2024-0002',
      studentId: 'student_s1', // Arjun Student ID
      title: 'Leaking pipe in boys washroom',
      description: 'The pipe under the sink in the boys washroom on 1st floor of Block B is leaking continuously, causing water logging on the floor. This is unhygienic.',
      categoryId: 'c2', // Plumbing
      priority: 'high',
      status: 'pending',
      building: 'Block B',
      floor: '1',
      roomNumber: 'Washroom B-101',
      locationNotes: 'Second sink from left',
    },
  });

  console.log('🌱 Seeding finished successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
