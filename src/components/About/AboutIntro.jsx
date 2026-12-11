import React from "react";

function AboutIntro() {
  return (
    <section className="!w-full !bg-gradient-to-br !from-white !via-[#f8fbff] !to-[#eaf3ff] !px-6 !py-10 sm:!px-10 md:!px-16 md:!py-14 lg:!px-20">
      <div className="!mx-auto !w-full !max-w-[1400px]">
        {/* Heading */}
        <h2 className="!mb-5 !mt-0 !font-['Quicksand'] !text-2xl !font-bold !leading-tight !text-[#073b9b] sm:!text-3xl md:!text-[32px]">
          Building Reliable Global Trade Partnerships
        </h2>

        {/* First Paragraph */}
        <p className="!mb-5 !mt-0 !max-w-[1250px] !font-['Quicksand'] !text-[13px] !font-normal !leading-[1.8] !text-[#444444] md:!text-[14px]">
          Captain's Choice is a sourcing and procurement partner that helps
          businesses connect with trusted manufacturers, suppliers, and global
          markets. We support organizations in identifying the right products,
          managing vendor relationships, coordinating production, and ensuring
          seamless delivery across diverse industries.
        </p>

        {/* Second Paragraph */}
        <p className="!mb-0 !mt-0 !max-w-[1250px] !font-['Quicksand'] !text-[13px] !font-normal !leading-[1.8] !text-[#444444] md:!text-[14px]">
          With a strong network of suppliers and manufacturing partners, we
          simplify complex procurement processes and help clients source quality
          products efficiently, competitively, and responsibly. Our team works
          closely with buyers and vendors to ensure transparency, consistency,
          and dependable execution at every stage of the supply chain.
        </p>
      </div>
    </section>
  );
}

export default AboutIntro;
