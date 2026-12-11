import React from "react";
import aboutBanner from "../../assets/aboutbanner.jpg";

function AboutBanner() {
  return (
    <section
      className="relative flex h-[150px] w-full items-center justify-center overflow-hidden sm:h-[140px] md:h-[170px] lg:h-[290px]"
      style={{
        backgroundImage: `url(${aboutBanner})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
      }}
    >
      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-black/55"></div>

      {/* Heading */}
      <div className="relative z-10 text-center">
        <h1 className="font-['Quicksand'] text-2xl font-semibold tracking-wide text-white sm:text-3xl md:text-4xl">
          About Us
        </h1>
      </div>
    </section>
  );
}

export default AboutBanner;
