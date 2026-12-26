"use server";

import { documentIdSchema } from "@nexa/shared";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin, retryFailedJob } from "@/lib/failed-jobs";

export async function retryJob(formData: FormData) {
  // Actions can be called without opening the page, so the check is repeated here.
  if (!isAdmin((await auth())?.user?.email)) notFound();
  await retryFailedJob(documentIdSchema.parse(formData.get("id")));
  revalidatePath("/app/admin/jobs");
}
