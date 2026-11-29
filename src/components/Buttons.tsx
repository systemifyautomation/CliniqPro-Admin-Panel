import { ChevronIcon } from "./icons/ArrowIcon";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type SharedButtonProps = {
  children?: ReactNode;
  className?: string;
};

type LinkButtonProps = SharedButtonProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "children" | "className" | "href"> & {
  href: string;
};

type NativeButtonProps = SharedButtonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className"> & {
  href?: never;
};

type ButtonProps = LinkButtonProps | NativeButtonProps;
type ActionButtonProps = ButtonProps & {
  baseClass: string;
  endIcon?: ReactNode;
};
type LearnMoreButtonProps = LinkButtonProps;

function buttonClass(baseClass: string, className = "") {
  return `${baseClass}${className ? ` ${className}` : ""}`;
}

function VideoIcon() {
  return <svg className="video-button-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="m6 4 9 6-9 6Z" /></svg>;
}

function ActionButton({ href, children, className = "", baseClass, endIcon, ...props }: ActionButtonProps) {
  const content = <><span className="button-text">{children}</span>{endIcon}</>;
  if (href) return <a className={buttonClass(baseClass, className)} href={href} {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}>{content}</a>;
  return <button className={buttonClass(baseClass, className)} type="button" {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}>{content}</button>;
}

export function PrimaryButton(props: ButtonProps) {
  return <ActionButton baseClass="btn" endIcon={<ChevronIcon />} {...props} />;
}

export function PrimaryTextButton(props: ButtonProps) {
  return <ActionButton baseClass="btn" {...props} />;
}

export function SecondaryButton(props: ButtonProps) {
  return <ActionButton baseClass="btn btn-secondary" endIcon={<ChevronIcon />} {...props} />;
}

export function SecondaryTextButton(props: ButtonProps) {
  return <ActionButton baseClass="btn btn-secondary" {...props} />;
}

export function SecondaryVideoButton(props: ButtonProps) {
  return <ActionButton baseClass="btn btn-secondary" endIcon={<VideoIcon />} {...props} />;
}

export function LearnMoreButton({ href, children = "En savoir plus", className = "", ...props }: LearnMoreButtonProps) {
  return <a className={className} href={href} {...props}><span className="button-text">{children}</span> <ChevronIcon /></a>;
}

export function LearnMoreTextButton({ href, children = "En savoir plus", className = "", ...props }: LearnMoreButtonProps) {
  return <a className={className} href={href} {...props}><span className="button-text">{children}</span></a>;
}
