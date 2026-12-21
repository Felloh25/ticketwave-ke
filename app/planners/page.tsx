"use client";
import { FiCamera, FiCheckCircle, FiMessageCircle, FiSpeaker, FiTag, FiTrendingUp } from "react-icons/fi";
import { useState } from "react";
import { supabase } from "@/lib/supabase";

const benefits = [
  {
    icon: FiTrendingUp,
    title: "Reach Thousands",
    desc: "Get your event in front of thousands of young Kenyans actively looking for experiences.",
    color: "border-red-600/20 hover:border-red-600/60",
    accent: "text-red-600",
  },
  {
    icon: FiTag,
    title: "Free Reservations",
    desc: "Attendees can reserve spots at free events in a few taps. Online ticket sales for paid events are coming soon.",
    color: "border-green-600/20 hover:border-green-600/60",
    accent: "text-green-700",
  },
  {
    icon: FiSpeaker,
    title: "Free Promotion",
    desc: "We promote your event on our platform and social media channels at no extra cost.",
    color: "border-red-600/20 hover:border-red-600/60",
    accent: "text-red-600",
  },
  {
    icon: FiMessageCircle,
    title: "Dedicated Support",
    desc: "Our team is available to help you set up and manage your event from start to finish.",
    color: "border-green-600/20 hover:border-green-600/60",
    accent: "text-green-700",
  },
];

const steps = [
  {
    step: "01",
    title: "Apply below",
    desc: "Fill in the application form with your contact details. No setup fee required.",
    color: "text-red-600",
  },
  {
    step: "02",
    title: "List your event",
    desc: "Add your event details — date, venue, ticket price, poster and description.",
    color: "text-green-700",
  },
  {
    step: "03",
    title: "Get approved",
    desc: "Our team reviews your event within 24 hours and publishes it live.",
    color: "text-red-600",
  },
  {
    step: "04",
    title: "Go live",
    desc: "Your event appears on TicketWave KE for people across Kenya to discover.",
    color: "text-green-700",
  },
];

const faqs = [
  {
    q: "How much does it cost to list an event?",
    a: "Listing your event on TicketWave KE is completely free.",
  },
  {
    q: "Can attendees buy tickets on TicketWave KE?",
    a: "Free events can be reserved on the site right now. Online payments for paid events are coming soon — until then, paid events are listed so people can discover them.",
  },
  {
    q: "How long does event approval take?",
    a: "Our team reviews and approves events within 24 hours of submission.",
  },
  {
    q: "Can I edit my event after it goes live?",
    a: "Yes — contact us through the Contact page with the changes and we'll update your listing. Major changes may require re-approval.",
  },
  {
    q: "What types of events can I list?",
    a: "All types — concerts, hackathons, food festivals, sports, comedy, networking events and more.",
  },
];

export default function PlannersPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    eventName: "",
    eventType: "",
    eventDate: "",
    eventLocation: "",
    eventPrice: "",
    expectedAttendance: "",
    eventDescription: "",
    message: "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>("");
  const [isDragging, setIsDragging] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleFileSelect(file: File | null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please choose an image file (JPG, PNG, etc.)");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Image is too large — please choose one under 5MB.");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    let imageUrl = "";

    if (imageFile) {
      const fileExt = imageFile.name.split(".").pop();
      const filePath = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("event-images")
        .upload(filePath, imageFile);

      if (uploadError) {
        console.error("Error uploading image:", uploadError);
        alert("We couldn't upload your image. You can still submit without it, or try a different file.");
      } else {
        const { data } = supabase.storage.from("event-images").getPublicUrl(filePath);
        imageUrl = data.publicUrl;
      }
    }

    const { error } = await supabase
      .from("planner_applications")
      .insert([{
        name: form.name,
        email: form.email,
        phone: form.phone,
        event_name: form.eventName,
        event_type: form.eventType,
        event_date: form.eventDate,
        event_location: form.eventLocation,
        event_price: parseInt(form.eventPrice) || 0,
        expected_attendance: parseInt(form.expectedAttendance) || 0,
        description: form.eventDescription,
        event_image: imageUrl,
        message: form.message,
      }]);
    if (error) {
      console.error("Error saving application:", error);
      alert("Something went wrong. Please try again.");
    } else {
      setSubmitted(true);
    }
    setLoading(false);
  }

  const inputClass = "bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-gray-900 text-sm placeholder-gray-400 focus:outline-none focus:border-red-600/50 transition";

  return (
    <div className="min-h-screen bg-white">

      {/* HERO */}
      <section className="relative overflow-hidden border-b border-gray-200 px-6 py-24 text-center">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(74,222,128,0.16),_transparent_40%)]" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600/10 blur-3xl" />
        <div className="relative z-10 mx-auto max-w-4xl">
          <span className="mb-6 inline-block rounded-full border border-green-600/30 bg-green-600/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.3em] text-green-700">
            For Event Planners
          </span>
          <h1 className="mb-6 text-4xl font-bold leading-tight tracking-tight text-gray-900 md:text-6xl">
            Plan Exceptional Events With Confidence
          </h1>
          <p className="mx-auto mb-10 max-w-2xl text-lg leading-relaxed text-gray-600">
            Everything you need to organize, manage, promote, and sell tickets from one powerful platform.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <a href="#apply" className="rounded-full bg-red-600 px-8 py-3.5 text-sm font-bold text-white transition hover:bg-red-700">
              Apply as a Planner
            </a>
            <a href="#how-it-works" className="rounded-full border border-gray-300 px-8 py-3.5 text-sm font-semibold text-gray-900 transition hover:bg-gray-50">
              How it works
            </a>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="px-6 py-20 border-b border-gray-200">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Why list on TicketWave KE?</h2>
            <p className="text-gray-500 text-sm">Everything you need to run a successful event</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {benefits.map((b) => (
              <div key={b.title} className={"bg-gray-50 border rounded-2xl p-6 transition " + b.color}>
                <b.icon className={"w-8 h-8 mb-4 " + b.accent} aria-hidden="true" />
                <h3 className={"font-bold text-lg mb-2 " + b.accent}>{b.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="px-6 py-20 border-b border-gray-200">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">How it works</h2>
            <p className="text-gray-500 text-sm">Get your event live in 4 simple steps</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {steps.map((item) => (
              <div key={item.step} className="flex flex-col items-center text-center">
                <span className={"text-5xl font-bold mb-4 opacity-30 " + item.color}>
                  {item.step}
                </span>
                <h3 className="text-gray-900 font-bold mb-2">{item.title}</h3>
                <p className="text-gray-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-6 py-20 border-b border-gray-200">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Frequently asked questions</h2>
            <p className="text-gray-500 text-sm">Everything you need to know</p>
          </div>
          <div className="flex flex-col gap-3">
            {faqs.map((faq, i) => (
              <div key={i} className="bg-gray-50 border border-gray-200 rounded-2xl overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between px-6 py-4 text-left">
                  <span className="text-gray-900 font-medium text-sm">{faq.q}</span>
                  <span className="text-red-600 text-xl">
                    {openFaq === i ? "−" : "+"}
                  </span>
                </button>
                {openFaq === i && (
                  <div className="px-6 pb-5">
                    <p className="text-gray-600 text-sm leading-relaxed">{faq.a}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* APPLICATION FORM */}
      <section id="apply" className="px-6 py-20">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-2">Apply as a Planner</h2>
            <p className="text-gray-500 text-sm">Fill in the form and we will get back to you within 24 hours</p>
          </div>

          {submitted ? (
            <div className="bg-red-600/10 border border-red-600/30 rounded-2xl p-10 text-center">
              <FiCheckCircle className="w-12 h-12 mx-auto mb-4 text-gray-400" aria-hidden="true" />
              <h3 className="text-red-600 font-bold text-xl mb-2">Application Received!</h3>
              <p className="text-gray-600 text-sm">
                Thanks for applying! Our team will review your application and get back to you within 24 hours.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-gray-50 border border-gray-200 rounded-2xl p-8 flex flex-col gap-5">

              <h3 className="text-gray-900 font-bold text-lg mb-2">Your Details</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Full Name</label>
                  <input
                    required
                    type="text"
                    placeholder="Felix Muthoka"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Email</label>
                  <input
                    required
                    type="email"
                    placeholder="you@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Phone Number</label>
                <input
                  required
                  type="tel"
                  placeholder="+254 7XXXXXXXXX"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div className="border-t border-gray-200 pt-5">
                <h3 className="text-gray-900 font-bold text-lg mb-5">Event Details</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Event Name</label>
                  <input
                    required
                    type="text"
                    placeholder="Name of your event"
                    value={form.eventName}
                    onChange={(e) => setForm({ ...form, eventName: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Event Type</label>
                  <select
                    required
                    value={form.eventType}
                    onChange={(e) => setForm({ ...form, eventType: e.target.value })}
                    className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-900 text-sm focus:outline-none focus:border-red-600/50 transition">
                    <option value="">Select type...</option>
                    <option>Music & Concert</option>
                    <option>Tech & Hackathon</option>
                    <option>Food & Drinks</option>
                    <option>Sports & Fitness</option>
                    <option>Art & Culture</option>
                    <option>Comedy & Theatre</option>
                    <option>Networking</option>
                    <option>Education</option>
                    <option>Family & Kids</option>
                    <option>Travel & Tours</option>
                    <option>Movie Night & Film</option>
                    <option>Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Event Date and Time</label>
                  <input
                    required
                    type="datetime-local"
                    value={form.eventDate}
                    onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                    className="bg-white border border-gray-200 rounded-xl px-4 py-3 text-gray-900 text-sm focus:outline-none focus:border-red-600/50 transition"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Location / Venue</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Carnivore, Nairobi"
                    value={form.eventLocation}
                    onChange={(e) => setForm({ ...form, eventLocation: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Ticket Price (KES)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    placeholder="0 for free events"
                    value={form.eventPrice}
                    onChange={(e) => setForm({ ...form, eventPrice: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Expected Attendance</label>
                  <input
                    required
                    type="number"
                    min="1"
                    placeholder="e.g. 500"
                    value={form.expectedAttendance}
                    onChange={(e) => setForm({ ...form, expectedAttendance: e.target.value })}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Event Image</label>
                <label
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFileSelect(e.dataTransfer.files?.[0] || null);
                  }}
                  className={"flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-xl px-4 py-8 cursor-pointer transition text-center " +
                    (isDragging
                      ? "border-red-600 bg-red-600/5"
                      : "border-gray-300 hover:border-gray-400")}>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Event preview"
                      className="w-full h-40 object-cover rounded-xl border border-gray-200"
                    />
                  ) : (
                    <>
                      <FiCamera className="w-8 h-8" aria-hidden="true" />
                      <p className="text-gray-900 text-sm font-medium">Drag & drop your event poster here</p>
                      <p className="text-gray-500 text-xs">or click to choose a file (JPG, PNG — max 5MB)</p>
                    </>
                  )}
                </label>
                {imageFile && (
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(""); }}
                    className="text-xs text-gray-500 hover:text-gray-900 transition self-start">
                    Remove image
                  </button>
                )}
                <p className="text-xs text-gray-400">If left empty, we will use a default image.</p>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Event Description</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe what your event is about..."
                  value={form.eventDescription}
                  onChange={(e) => setForm({ ...form, eventDescription: e.target.value })}
                  className={inputClass + " resize-none"}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs text-gray-600 font-medium uppercase tracking-wider">Additional Message</label>
                <textarea
                  rows={3}
                  placeholder="Anything else you want us to know..."
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  className={inputClass + " resize-none"}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="bg-red-600 text-white py-3.5 rounded-full font-bold text-sm hover:bg-red-700 transition mt-2 disabled:opacity-50 disabled:cursor-not-allowed">
                {loading ? "Submitting..." : "Submit Application"}
              </button>

            </form>
          )}
        </div>
      </section>

    </div>
  );
}