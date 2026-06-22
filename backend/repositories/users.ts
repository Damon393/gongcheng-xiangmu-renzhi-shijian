import { db, isDatabaseConfigured } from '../db';
import { users, InsertUser, insertUserSchema } from '../db/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { localStore } from '../services/localStore';

// Use Zod-inferred type for repository inputs so routes can pass
// `insertUserSchema.parse(...)` directly without type mismatches.
type CreateUserInput = z.infer<typeof insertUserSchema>;

export class UserRepository {
  async create(userData: CreateUserInput) {
    const hashedPassword = await bcrypt.hash(userData.password, 10);
    const now = new Date();

    if (!isDatabaseConfigured) {
      const users = localStore.getUsers();
      const user = {
        id: randomUUID(),
        name: userData.name,
        email: userData.email,
        password: hashedPassword,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      users.push(user);
      localStore.saveUsers(users);
      return user;
    }

    const id = randomUUID();
    await db!
      .insert(users)
      .values({
        id,
        ...userData,
        password: hashedPassword,
      } as InsertUser);
    const [user] = await db!.select().from(users).where(eq(users.id, id));

    return user;
  }

  async findByEmail(email: string) {
    if (!isDatabaseConfigured) {
      return localStore
        .getUsers()
        .find((user) => user.email.toLowerCase() === email.toLowerCase());
    }

    const [user] = await db!.select().from(users).where(eq(users.email, email));

    return user;
  }

  async findAll() {
    if (!isDatabaseConfigured) {
      return localStore.getUsers();
    }

    return await db!.select().from(users);
  }

  async verifyPassword(plainPassword: string, hashedPassword: string) {
    return bcrypt.compare(plainPassword, hashedPassword);
  }
}
export const userRepository = new UserRepository();
