import type { ComponentProps, ReactNode } from "react";
import { Alert } from "panelui-web/alert";
import { Field } from "panelui-web/field";
import { Input } from "panelui-web/input";

export function TextField({
  label,
  error,
  description,
  ...input
}: Omit<ComponentProps<typeof Input>, "size"> & {
  label: string;
  error?: string;
  description?: ReactNode;
}) {
  return (
    <Field invalid={Boolean(error)}>
      <Field.Label>{label}</Field.Label>
      <Input size="lg" aria-invalid={error ? true : undefined} {...input} />
      {description && <Field.Description>{description}</Field.Description>}
      {error && <Field.Error match>{error}</Field.Error>}
    </Field>
  );
}

export function Notice({
  tone,
  role,
  children,
}: {
  tone: "success" | "destructive";
  role?: string;
  children: ReactNode;
}) {
  return (
    <Alert tone={tone} variant="plain" role={role}>
      <Alert.Icon />
      <Alert.Description>{children}</Alert.Description>
    </Alert>
  );
}
