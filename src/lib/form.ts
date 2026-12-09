import { startTransition, type FormEvent } from "react";

/**
 * Submit a form through a `useActionState` action without React 19's automatic form reset.
 * With `<form action={...}>`, React clears every typed value after each submit, even when the
 * server returns a validation error, so people would have to type everything again.
 * Use as `<form onSubmit={keepValues(action)}>`. The clicked button's name/value is still sent.
 */
export const keepValues = (action: (formData: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
  const data = new FormData(e.currentTarget, submitter);
  startTransition(() => action(data));
};
