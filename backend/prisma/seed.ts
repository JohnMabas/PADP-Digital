/**
 * prisma/seed.ts
 *
 * PADP Digital — Development seed script.
 *
 * PURPOSE:
 *   Creates a minimal set of reference records sufficient to run and
 *   demonstrate the application locally. All records are clearly labelled
 *   as DEMONSTRATION DATA — not official PADP records.
 *
 * RULES (from skills.md §11):
 *   - Safe to rerun: uses upsert so running twice creates no duplicates.
 *   - No real personal data, real PADP staff names or real farmer details.
 *   - No invented official PADP departments, zones or policies.
 *   - Production environments must NOT be seeded with this data.
 *   - All codes and names are prefixed with [DEMO] to make origin obvious.
 *
 * USAGE:
 *   npm run db:seed
 *   — or —
 *   npx ts-node prisma/seed.ts
 *
 * WHAT IS CREATED:
 *   1. One ADMIN user (for local development login testing in Phase 3)
 *   2. One sample department (labelled DEMO)
 *   3. One zone → block → cell → village geographical chain (labelled DEMO)
 *   4. One sample programme (DRAFT status — not visible to farmers)
 *
 * WHAT IS NOT CREATED:
 *   - Real farmer records
 *   - Real staff records
 *   - Real PADP organisational data
 *   - Any agricultural input or inventory data (removed from scope)
 */

import { PrismaClient, StaffRole, AccountStatus, ProgrammeStatus } from '@prisma/client';
import { PERMISSIONS, SYSTEM_ROLES } from '../src/modules/rbac/permissions.registry';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.log('🌱 PADP Digital — running development seed...');
  console.log('   All records are DEMONSTRATION DATA only.\n');

  // -------------------------------------------------------------------------
  // 1. Demo admin user
  //    Password hash and Google ID are null — authentication is Phase 3.
  //    This record exists only to test user-related FK references locally.
  // -------------------------------------------------------------------------

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@demo.padpdigital.local' },
    update: {},
    create: {
      email: 'admin@demo.padpdigital.local',
      fullName: '[DEMO] System Administrator',
      role: StaffRole.ADMIN,
      status: AccountStatus.ACTIVE,
      isVerified: true,
    },
  });

  console.log(`✅ Demo admin user: ${adminUser.email} (id: ${adminUser.id})`);

  // -------------------------------------------------------------------------
  // 2. Demo department
  //    [REQUIRES PADP VALIDATION] — official department names must be
  //    confirmed before any real department records are created.
  // -------------------------------------------------------------------------

  const demoDept = await prisma.department.upsert({
    where: { code: 'DEMO-DEPT-01' },
    update: {},
    create: {
      name: '[DEMO] Extension Services Directorate',
      code: 'DEMO-DEPT-01',
      description:
        'DEMONSTRATION RECORD ONLY. Official department name and structure must be validated with PADP.',
      isActive: true,
    },
  });

  console.log(`✅ Demo department: ${demoDept.name} (id: ${demoDept.id})`);

  // -------------------------------------------------------------------------
  // 3. Demo geographical hierarchy: Zone → Block → Cell → Village
  //    [REQUIRES PADP VALIDATION] — official zone/block/cell names, codes
  //    and counts must be confirmed with PADP.
  // -------------------------------------------------------------------------

  const demoZone = await prisma.zone.upsert({
    where: { code: 'DEMO-ZONE-N1' },
    update: {},
    create: {
      name: '[DEMO] North Zone',
      code: 'DEMO-ZONE-N1',
      description: 'DEMONSTRATION RECORD ONLY. Not an official PADP zone.',
      isActive: true,
    },
  });

  console.log(`✅ Demo zone: ${demoZone.name} (id: ${demoZone.id})`);

  const demoBlock = await prisma.block.upsert({
    where: { code: 'DEMO-BLK-N1-01' },
    update: {},
    create: {
      name: '[DEMO] Block Alpha',
      code: 'DEMO-BLK-N1-01',
      zoneId: demoZone.id,
      description: 'DEMONSTRATION RECORD ONLY.',
      isActive: true,
    },
  });

  console.log(`✅ Demo block: ${demoBlock.name} (id: ${demoBlock.id})`);

  const demoCell = await prisma.cell.upsert({
    where: { code: 'DEMO-CELL-A1-01' },
    update: {},
    create: {
      name: '[DEMO] Cell 01',
      code: 'DEMO-CELL-A1-01',
      blockId: demoBlock.id,
      description: 'DEMONSTRATION RECORD ONLY.',
      isActive: true,
    },
  });

  console.log(`✅ Demo cell: ${demoCell.name} (id: ${demoCell.id})`);

  const demoVillage = await prisma.village.upsert({
    where: { id: 'seed-village-demo-001' },
    update: {},
    create: {
      id: 'seed-village-demo-001',
      name: '[DEMO] Sample Village',
      cellId: demoCell.id,
      description: 'DEMONSTRATION RECORD ONLY.',
      isActive: true,
    },
  });

  console.log(`✅ Demo village: ${demoVillage.name} (id: ${demoVillage.id})`);

  // -------------------------------------------------------------------------
  // 4. Demo programme (DRAFT — not visible to farmers)
  //    Phase 7: uses lifecycleStatus for the richer workflow status.
  // -------------------------------------------------------------------------

  const demoProgramme = await prisma.programme.upsert({
    where: { code: 'DEMO-PROG-2026-01' },
    update: { lifecycleStatus: 'DRAFT' },
    create: {
      name: '[DEMO] 2026 Agricultural Support Programme',
      code: 'DEMO-PROG-2026-01',
      description:
        'DEMONSTRATION RECORD ONLY. Not an official PADP programme.',
      programmeType: 'Agricultural Support',
      status: ProgrammeStatus.DRAFT,
      lifecycleStatus: 'DRAFT',
      departmentId: demoDept.id,
      managerId: adminUser.id,
      targetZones: [demoZone.id],
    },
  });

  console.log(`✅ Demo programme: ${demoProgramme.name} (id: ${demoProgramme.id})`);

  // -------------------------------------------------------------------------
  // 5. RBAC — seed all system permissions
  // -------------------------------------------------------------------------

  console.log('\n📋 Seeding permissions...');
  for (const perm of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { code: perm.code },
      update: {},
      create: {
        name: perm.name,
        code: perm.code,
        description: perm.description,
        module: perm.module,
        action: perm.action,
      },
    });
  }
  console.log(`✅ ${PERMISSIONS.length} permissions seeded.`);

  // -------------------------------------------------------------------------
  // 6. RBAC — seed system roles and assign permissions
  // -------------------------------------------------------------------------

  console.log('\n📋 Seeding system roles...');
  for (const roleDef of SYSTEM_ROLES) {
    const role = await prisma.role.upsert({
      where: { code: roleDef.code },
      update: { name: roleDef.name, description: roleDef.description },
      create: {
        name: roleDef.name,
        code: roleDef.code,
        description: roleDef.description,
        isSystem: roleDef.isSystem,
        isActive: true,
      },
    });

    // Assign permissions to this role (upsert to avoid duplicates)
    for (const permCode of roleDef.permissions) {
      const perm = await prisma.permission.findUnique({ where: { code: permCode } });
      if (!perm) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
    }

    console.log(`  ✅ Role: ${role.name} (${roleDef.permissions.length} permissions)`);
  }

  // Assign SUPER_ADMIN role to the demo admin user
  const superAdminRole = await prisma.role.findUnique({ where: { code: 'SUPER_ADMIN' } });
  if (superAdminRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUser.id, roleId: superAdminRole.id } },
      update: {},
      create: { userId: adminUser.id, roleId: superAdminRole.id, isActive: true },
    });
    console.log(`\n✅ Demo admin user assigned SUPER_ADMIN role.`);
  }

  // -------------------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------------------

  console.log('\n📋 Seed summary:');
  console.log('   Users        :', await prisma.user.count());
  console.log('   Departments  :', await prisma.department.count());
  console.log('   Zones        :', await prisma.zone.count());
  console.log('   Blocks       :', await prisma.block.count());
  console.log('   Cells        :', await prisma.cell.count());
  console.log('   Villages     :', await prisma.village.count());
  console.log('   Programmes   :', await prisma.programme.count());
  console.log('   Permissions  :', await prisma.permission.count());
  console.log('   Roles        :', await prisma.role.count());
  console.log('   User roles   :', await prisma.userRole.count());
  console.log('\n✅ Seed complete. All records are DEMONSTRATION DATA only.');
  console.log('   Do not use this seed data in a production environment.');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
