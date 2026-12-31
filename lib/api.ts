import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";

/** Turns errors into JSON. Unknown errors are logged, and the user gets a generic message. */
export function route<Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (error) {
      if (error instanceof AppError) return NextResponse.json({ error: error.message }, { status: error.status });
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return NextResponse.json({ error: "The request is not valid." }, { status: 400 });
      }
      console.error(error);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function readJson<T>(request: Request, schema: ZodType<T>): Promise<T> {
  return schema.parse(await request.json());
}
