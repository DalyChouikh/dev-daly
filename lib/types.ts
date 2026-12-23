import { z } from "zod";

/** Contact form submission */
export const ContactFormSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.email("Invalid email address"),
  message: z.string().min(10, "Message must be at least 10 characters"),
});
export type ContactForm = z.infer<typeof ContactFormSchema>;
