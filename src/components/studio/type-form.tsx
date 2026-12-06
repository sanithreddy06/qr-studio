"use client";

import { useEffect, useId, useState } from "react";
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Switch } from "@/components/ui/controls";
import { Input, Textarea } from "@/components/ui/input";
import type { FieldDef } from "@/lib/qr/fields";
import type { QRTypeDef, Values } from "@/lib/qr/registry";
import { cn } from "@/lib/utils";

/* eslint-disable @typescript-eslint/no-explicit-any */

function getError(errors: FieldErrors<Values>, path: string): string | undefined {
  const parts = path.split(".");
  let node: any = errors;
  for (const p of parts) node = node?.[p];
  return node?.message as string | undefined;
}

function isVisible(field: FieldDef, values: Values): boolean {
  if (!field.showWhen) return true;
  const current = values[field.showWhen.field];
  const expected = field.showWhen.equals;
  if (Array.isArray(expected)) return expected.includes(current);
  return (current ?? false) === expected;
}

interface FieldProps {
  field: FieldDef;
  name: string;
  control: Control<Values>;
  register: UseFormRegister<Values>;
  error?: string;
  compact?: boolean;
}

function inputType(kind: FieldDef["kind"]): string {
  switch (kind) {
    case "email":
      return "email";
    case "tel":
      return "tel";
    case "url":
      return "url";
    case "datetime":
      return "datetime-local";
    case "date":
      return "date";
    default:
      return "text";
  }
}

function PasswordInput(props: React.ComponentProps<typeof Input>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? "text" : "password"} className="pr-10" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-surface-muted hover:text-foreground"
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function Field({ field, name, control, register, error, compact }: FieldProps) {
  const id = useId();
  const describedBy =
    [field.description ? `${id}-desc` : null, error ? `${id}-err` : null].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
    placeholder: field.placeholder,
    autoComplete: field.autoComplete ?? "off",
    inputMode: field.inputMode,
    maxLength: field.maxLength,
  } as const;

  let control_: React.ReactNode;
  if (field.kind === "switch") {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-4 rounded-xl border border-border bg-surface px-3.5 py-3",
          !field.half && "sm:col-span-2",
        )}
      >
        <Label htmlFor={id} className="font-normal">
          {field.label}
        </Label>
        <Controller
          control={control}
          name={name}
          render={({ field: f }) => <Switch id={id} checked={Boolean(f.value)} onCheckedChange={f.onChange} />}
        />
      </div>
    );
  }
  if (field.kind === "select") {
    control_ = (
      <Controller
        control={control}
        name={name}
        render={({ field: f }) => (
          <Select value={f.value} onValueChange={f.onChange}>
            <SelectTrigger id={id} aria-describedby={describedBy}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {field.options?.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    );
  } else if (field.kind === "textarea") {
    control_ = <Textarea {...common} rows={field.rows ?? 3} {...register(name)} />;
  } else if (field.kind === "password") {
    control_ = <PasswordInput {...common} {...register(name)} />;
  } else {
    control_ = (
      <Input
        {...common}
        type={field.kind === "number" ? "text" : inputType(field.kind)}
        spellCheck={field.kind === "text" ? undefined : false}
        autoCapitalize={["url", "email", "tel"].includes(field.kind) ? "off" : undefined}
        {...register(name)}
      />
    );
  }

  return (
    <div className={cn("grid content-start gap-1.5", !field.half && "sm:col-span-2")}>
      <Label htmlFor={id} className={cn(compact && "text-[11.5px] font-medium text-muted-foreground")}>
        {field.label}
        {field.optional && !compact && <span className="font-normal text-subtle-foreground">Optional</span>}
      </Label>
      {control_}
      {field.description && !error && (
        <p id={`${id}-desc`} className="text-[12.5px] leading-snug text-muted-foreground">
          {field.description}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="text-[12.5px] leading-snug text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function ListField({
  field,
  control,
  register,
  errors,
}: {
  field: FieldDef;
  control: Control<Values>;
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: field.name });
  const max = field.maxItems ?? 20;
  const min = field.minItems ?? 0;
  const blank = Object.fromEntries((field.itemFields ?? []).map((f) => [f.name, ""]));
  const rootError = getError(errors, field.name) ?? (errors as any)?.[field.name]?.root?.message;

  return (
    <fieldset className="grid gap-2 sm:col-span-2">
      <legend className="mb-1.5 flex w-full items-center justify-between text-[13px] font-medium">
        {field.label}
        <span className="text-[12px] font-normal text-subtle-foreground">
          {fields.length} / {max}
        </span>
      </legend>
      <div className="grid gap-2">
        {fields.map((item, index) => (
          <div
            key={item.id}
            className="group relative grid gap-2 rounded-xl border border-border bg-surface-muted/40 p-2.5 pr-11 sm:grid-cols-2"
          >
            {(field.itemFields ?? []).map((sub) => (
              <Field
                key={sub.name}
                field={{
                  ...sub,
                  label: `${sub.label} ${index + 1}`,
                  placeholder: sub.placeholder === "Optional" ? undefined : sub.placeholder,
                }}
                name={`${field.name}.${index}.${sub.name}`}
                control={control}
                register={register}
                error={getError(errors, `${field.name}.${index}.${sub.name}`)}
                compact
              />
            ))}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute top-2.5 right-1.5"
              onClick={() => remove(index)}
              disabled={fields.length <= Math.max(min, 0) && min > 0}
              aria-label={`Remove ${field.itemLabel ?? "item"} ${index + 1}`}
            >
              <X />
            </Button>
          </div>
        ))}
      </div>
      {rootError && <p className="text-[12.5px] text-danger">{rootError}</p>}
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="justify-self-start"
        onClick={() => append(blank)}
        disabled={fields.length >= max}
      >
        <Plus /> Add {field.itemLabel ?? "item"}
      </Button>
    </fieldset>
  );
}

export function TypeForm({
  type,
  initialValues,
  onValuesChange,
}: {
  type: QRTypeDef;
  initialValues: Values;
  onValuesChange: (values: Values) => void;
}) {
  const form = useForm<Values>({
    defaultValues: initialValues,
    resolver: zodResolver(type.schema as any),
    mode: "onTouched",
    reValidateMode: "onChange",
  });
  const values = useWatch({ control: form.control }) as Values;

  useEffect(() => {
    onValuesChange(values);
  }, [values, onValuesChange]);

  // Show errors for prefilled content (e.g. reopened from history) right away,
  // but never for an untouched form.
  const { trigger } = form;
  useEffect(() => {
    if (JSON.stringify(initialValues) !== JSON.stringify(type.defaults)) void trigger();
  }, [initialValues, type.defaults, trigger]);

  const { errors } = form.formState;

  return (
    <form
      noValidate
      onSubmit={(e) => e.preventDefault()}
      className="grid gap-x-3 gap-y-4 sm:grid-cols-2"
      aria-label={`${type.name} details`}
    >
      {type.fields.map((field) => {
        if (!isVisible(field, values)) return null;
        if (field.kind === "list") {
          return (
            <ListField key={field.name} field={field} control={form.control} register={form.register} errors={errors} />
          );
        }
        return (
          <Field
            key={field.name}
            field={field}
            name={field.name}
            control={form.control}
            register={form.register}
            error={getError(errors, field.name)}
          />
        );
      })}
    </form>
  );
}
