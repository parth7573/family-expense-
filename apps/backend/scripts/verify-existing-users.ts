import 'dotenv/config';
import mongoose from 'mongoose';
import { firebaseAdminAuth } from '../src/config/firebase';
import { env } from '../src/config/env';
import { UserModel } from '../src/models/User.model';

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  await mongoose.connect(env.MONGODB_URI);
  const users = await UserModel.find({}).select('firebaseUid').lean();
  let updated = 0;
  for (const user of users) {
    if (dryRun) {
      updated += 1;
      continue;
    }
    await firebaseAdminAuth.updateUser(user.firebaseUid, { emailVerified: true });
    updated += 1;
  }
  console.info(JSON.stringify({ dryRun, existingUsers: users.length, verifiedUsers: updated }));
  await mongoose.disconnect();
}

void main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
