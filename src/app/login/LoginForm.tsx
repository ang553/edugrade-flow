"use client";

import { Lock, LogIn, Mail } from "lucide-react";
import { useActionState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { loginAction, type LoginActionState } from "./actions";

const initialState: LoginActionState = {};

export function LoginForm() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-5">
      {state?.error ? <Alert variant="danger">{state.error}</Alert> : null}

      <Input
        id="email"
        name="email"
        type="email"
        required
        autoComplete="email"
        defaultValue={state?.email ?? ""}
        placeholder="usuario@demo.edugrade.local"
        className="bg-input-surface"
        label={
          <span className="inline-flex items-center gap-2 font-semibold text-brand-deep">
            <Mail className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <span>Correo institucional</span>
          </span>
        }
      />

      <Input
        id="password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="••••••••"
        enablePasswordToggle
        className="bg-input-surface"
        label={
          <span className="inline-flex items-center gap-2 font-semibold text-brand-deep">
            <Lock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            <span>Contraseña</span>
          </span>
        }
      />

      <div className="pt-1">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={isPending}
          leadingIcon={<LogIn className="h-4 w-4" />}
          className="w-full font-semibold"
        >
          {isPending ? "Verificando acceso..." : "Iniciar sesión"}
        </Button>
      </div>

      <p className="pt-1 text-center text-xs leading-5 text-muted-foreground">
        ¿Olvidó su contraseña? Solicite el restablecimiento en Secretaría
        Académica.
      </p>
    </form>
  );
}
