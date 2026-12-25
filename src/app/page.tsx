import Form from "next/form";
import Link from "next/link";
import NextTrips from "@/components/NextTrips";
import TripFilters from "@/components/TripFilters";
import { POPULAR_DESTINATIONS } from "@/lib/constants/universities";

const STEPS = [
  {
    title: "Prove you're a student",
    text: "Confirm your university student email and you're in. Without one, send a photo of your student ID and a selfie, and a person checks them.",
  },
  {
    title: "Pick a trip or post one",
    text: "See the dates, the plan and the cost per person before you ask to join.",
  },
  {
    title: "Get accepted, then talk",
    text: "The host reads your request. Once you're accepted, you get the trip's WhatsApp group link.",
  },
];

const SAFETY = [
  {
    title: "Meet on campus first",
    text: "Get everyone together somewhere public before the trip. If a host refuses, don't go.",
  },
  {
    title: "Don't pay the full cost in advance",
    text: "Check each other's student IDs and agree what a deposit covers before sending money.",
  },
  {
    title: "Tell someone at home",
    text: "Share your route, return date and the host's name with family or a friend.",
  },
];

export default function HomePage() {
  return (
    <>
      <section className="bg-band text-white">
        <div className="container-page pt-14 pb-28 sm:pt-20">
          <h1 className="max-w-3xl text-5xl sm:text-7xl">Your friends can&apos;t go. These students can.</h1>
          <p className="mt-5 max-w-xl text-xl">
            Join a group trip planned by verified students from universities across Bangladesh, and split
            the cost.
          </p>
        </div>
      </section>

      <div className="container-page -mt-16">
        <Form
          action="/tours"
          className="panel grid gap-4 p-5 sm:grid-cols-3 sm:p-6 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end"
        >
          <TripFilters />
          <button type="submit" className="btn btn-marigold sm:col-span-3 lg:col-span-1">
            Find trips
          </button>
        </Form>
      </div>

      <section className="container-page pt-16">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h2 className="text-3xl sm:text-4xl">Leaving soon</h2>
          <Link href="/tours" className="link">
            See all trips
          </Link>
        </div>
        <NextTrips />
      </section>

      <section className="container-page pt-20">
        <h2 className="text-3xl sm:text-4xl">How it works</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map(({ title, text }, i) => (
            <li key={title} className="flex gap-4">
              <span className="text-5xl leading-none font-bold text-brand-text" aria-hidden>
                {i + 1}
              </span>
              <div>
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-page pt-20">
        <h2 className="text-3xl sm:text-4xl">Where students go</h2>
        <ul className="mt-6 grid gap-x-8 sm:grid-cols-2">
          {POPULAR_DESTINATIONS.map((destination) => (
            <li key={destination} className="border-b border-line">
              <Link
                href={`/tours?destination=${encodeURIComponent(destination)}`}
                className="block py-3 text-xl font-medium underline-offset-4 hover:text-brand-text hover:underline"
              >
                {destination}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="safety" className="container-page scroll-mt-20 pt-20">
        <div className="grid gap-8 rounded-xl bg-sunken p-6 sm:p-10 md:grid-cols-[1fr_2fr]">
          <h2 className="text-3xl sm:text-4xl">Before you travel with new people</h2>
          <ul className="space-y-5">
            {SAFETY.map(({ title, text }) => (
              <li key={title}>
                <h3 className="text-xl font-bold">{title}</h3>
                <p className="text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
