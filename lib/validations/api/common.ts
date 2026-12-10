import { z } from "zod";

export function createPositiveIntQuerySchema(label: string, max?: number) {
  const numberRule =
    max !== undefined
      ? z
          .number({ message: `Parameter ${label} harus berupa angka.` })
          .int({ message: `Parameter ${label} harus berupa bilangan bulat.` })
          .min(1, { message: `Parameter ${label} minimal 1.` })
          .max(max, { message: `Parameter ${label} maksimal ${max}.` })
      : z
          .number({ message: `Parameter ${label} harus berupa angka.` })
          .int({ message: `Parameter ${label} harus berupa bilangan bulat.` })
          .min(1, { message: `Parameter ${label} minimal 1.` });

  return z
    .string({ message: `Parameter ${label} wajib berupa bilangan bulat positif.` })
    .trim()
    .regex(/^\d+$/, {
      message: `Parameter ${label} wajib berupa bilangan bulat positif.`,
    })
    .transform((val) => Number.parseInt(val, 10))
    .pipe(numberRule);
}

export function createBooleanQuerySchema(label: string) {
  return z
    .enum(["true", "false"], {
      message: `Parameter ${label} harus bernilai 'true' atau 'false'.`,
    })
    .transform((val) => val === "true");
}

export const BasePaginationQueryShape = {
  page: createPositiveIntQuerySchema("page")
    .optional()
    .transform((val) => val ?? 1),
  limit: createPositiveIntQuerySchema("limit", 50)
    .optional()
    .transform((val) => val ?? 20),
};
