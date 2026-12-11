import React from "react";

const benefits = [
  "Global supplier and vendor network",
  "End-to-end procurement support",
  "Quality-driven sourcing processes",
  "Transparent communication and reporting",
  "Reliable delivery coordination",
  "Long-term partnership approach",
  "Flexible solutions tailored to client requirements",
];

function WhyChooseUs() {
  return (
    <section className="why-choose-us">
      <div className="why-choose-us-container">
        <h2>Why Businesses Choose Captain's Choice</h2>

        <ul className="why-choose-us-list">
          {benefits.map((benefit, index) => (
            <li key={index}>{benefit}</li>
          ))}
        </ul>

        <p className="why-choose-us-footer">
          Captain's Choice delivers more than sourcing solutions—we build
          dependable trade relationships that help businesses grow with
          confidence.
        </p>
      </div>
    </section>
  );
}

export default WhyChooseUs;
