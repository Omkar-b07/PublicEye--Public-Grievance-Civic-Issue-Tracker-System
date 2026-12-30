import { createElement, useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, Phone, UserRound } from 'lucide-react';

export function Field({ label, name, icon: Icon, children, ...props }) {
  return <div>
    <label htmlFor={name}>{label}</label>
    <div className="field">
      {createElement(Icon, { size: 18, 'aria-hidden': true })}
      <input id={name} name={name} {...props} />
      {children}
    </div>
  </div>;
}

export function Email({ value }) {
  return <Field label="Email address" icon={Mail} type="email" name="email" autoComplete="email"
    required maxLength={254} placeholder="you@example.com" defaultValue={value} readOnly={Boolean(value)} />;
}

export function Name({ value }) {
  return <Field label="Full name" icon={UserRound} name="name" autoComplete="name" placeholder="Enter your full name"
    required minLength={2} maxLength={100} defaultValue={value} />;
}

export function PhoneField({ value }) {
  return <Field label={<>Phone number <small>(optional)</small></>} type="tel" name="phone" autoComplete="tel"
    icon={Phone} maxLength={28} placeholder="Enter your phone number" defaultValue={value} />;
}

export function Password({ confirm, current }) {
  const [visible, setVisible] = useState(false);
  const label = confirm ? 'Confirm password' : 'Password';
  return <Field icon={LockKeyhole} name={confirm ? 'confirmPassword' : 'password'} label={label}
    type={visible ? 'text' : 'password'} autoComplete={current ? 'current-password' : 'new-password'}
    required minLength={current ? 1 : 8} placeholder={confirm ? 'Re-enter your password' : current ? 'Enter your password' : 'At least 8 characters'}>
    <button type="button" className="icon" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
      onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
  </Field>;
}
