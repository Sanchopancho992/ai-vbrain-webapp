import Link from "next/link";
import { ReactNode } from "react";

//ARCHIVE
//Not used in the most recent version of the deployed web app but may be a useful component for future features

type BreadcrumbItem = {
  href: string;
  title: string | ReactNode;
};

type BreadcrumbProps = {
  items: BreadcrumbItem[];
};

export default function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav
      className="inline-flex py-2 items-start text-white bg-[#212D48] pl-60"
      aria-label="Breadcrumb"
    >
      <ol className="flex items-center space-x-2 rtl:space-x-reverse">
        {items.map((item, index) => (
          <li key={index} className="flex items-center">
            {index > 0 && (
              <svg
                className="w-4 h-4 mx-2 text-gray-500 rtl:rotate-180"
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 5l7 7-7 7"
                />
              </svg>
            )}
            <Link
              href={item.href}
              className={`text-sm font-medium ${
                index === items.length - 1
                  ? "text-white"
                  : "text-gray-300 hover:text-blue-400"
              }`}
            >
              {item.title}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
