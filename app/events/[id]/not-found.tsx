import Link from "next/link";
import { FiSearch } from "react-icons/fi";

// Shown (with a real 404, so Google drops it) for events that ended, were
// removed or never existed.
export default function EventNotFound() {
  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center text-center px-6">
      <FiSearch className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
      <h1 className="text-gray-900 font-bold text-xl mb-2">Event not found</h1>
      <p className="text-gray-500 text-sm mb-6">This event may have been removed or does not exist.</p>
      <Link href="/events" className="bg-red-600 text-white px-6 py-3 rounded-full text-sm font-bold hover:bg-red-700 transition">
        Browse All Events
      </Link>
    </div>
  );
}
