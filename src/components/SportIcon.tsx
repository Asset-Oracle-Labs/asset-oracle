import type { CSSProperties } from "react";

export type SportKind = "football" | "basketball" | "tennis" | "american-football" | "hockey" | "cricket" | "mma" | "rugby" | "formula-1";

type SportIconProps = {
  sport: SportKind;
  size?: number;
  className?: string;
};

const icons: Record<"football" | "basketball" | "tennis", string> = {
  football: "UklGRoYEAABXRUJQVlA4IHoEAADwGQCdASpgAGAAPt1cpUyopSOiMBOeMRAbiWgAwcQcW1PFPqH0/Td/mMRr04tQ1z7d0Ssh757zQb/rodJIkvcGBygs0AAH2TMXIbFVszIo/3h1E2bwM4Wpd6v+YbZxkbPI1/qaEVEv+5lj2GsGy1hmtH+ll1KPD4lKH1yL+A61YvS+Aof1agowmmDB6SK32EAcuC4eSxj9Ad0cHay7jneEDrvrf9B+WBEc5ExKFlfl5UTMZwD7HP/fikE2riosZQVVQ97/s4F1fSH2kE2RkBHeMOtZQGfuzbAA/vrsFkVAA5xj4ckvb0PXSvcvGQyBQ6W+I889Vr7a0KmI3HcfBw8UvCAe1gPL+J/lCendatqHDvVtDeU6p9WC6ASTmhZlJ9IR37dbwR43NiyzbtXLS1nfHtR8+7ddGZ+tHGtbvc+j8cTcanLzBhJchoRUbetfFq5AbYNfDT1Spyvu34Fn+GPSpCYDV59EQd9EdvsKL0UqA09L5UgTN+qOqm5kRxqUI+b2v1v/AUMHsACVyDUYJE0aJxzSLlGC0a/U/sWVjKYDgV6cCcOLcHeB7j9yFPC2aLclB71JQD9Ar6SDaFocAcxQhUUZj1DOgJRJCEZuIDTa+XYvfKtp7hqdPLzIwtwo5MoC2ZdJWNfbF+WQdPvXe1NNLoOrOIahOwXo7R+6A16C/EAbLyEN5PWqeVg/l4CCnwDo5Q0x38kDd+VzzKUt1zXf8JrDyOnB7Dyzj0CtRJ/YZAxBHyhBBYcBzZ79Y9JyCgvQuueiMdafSBzjCpeHnV7jBRlJKnApqI0JLuVhAYJ+5fgSeK/lP5ejriYN/oxQPoVRyuCZWRUl21bNBYpp/mKE/G3ENNUZui3L12EydrWjTDXYqfpKxYIoB18kYuTtYMkwXL420aXQ5BfaOpSrWo2hnMWLb/C4l4XL2ZRIqDL2yDShv4wY8KtCKaaiMP/rxOswOPTHFB2GjW7PV2/yvMNdvF8EYSq93rrNBiwSpS3E0PqpTS0IkUe5Mt3IJEgwYBOcEu74Jij6E0dIjAUmt07cWb1hLEbEdcnFMr7Ipj7/X52XQnEiZPrxRluBTU4WV7UpnWZE9LVIARkGE6viehNQLDGjDYrqIgcb/NS9o5Spwr++YpZnhAVKfheGSh4gBM+qO/uoDmCMEHAe5iPGyBYEu5TR2gTyuQzUv8VMK8R/CBzR+0D7SYinaNLA0DmlHBtm7LUbLCls2hJWCV5ukKhxclDEdePROwBdWccJag2PkEMrY/mxQj/djbhaxrynDWjgljrtgk9w/STjXrP2/2Yt1INPpidqh6b/tIdg7pfE7p7mLub+u6bcupMVvpiiSJtZfY9oF+5RRYUWbdwR51O0+2oZURNrSQOP+3t/u2rIO00vxy1mNiJSiMyP3WkLsOcDQG+lE2obljweHOOJM90g7DP3Gx2ezY6KjoKIevfx31z6HpD2KYrjd5WEailKxqaE+/aP6L3zB+nkOmeI+HdpdMNLACJ6oopegUtgAYFuaTOvY0Dk+TiFlAA=",
  basketball: "UklGRvgEAABXRUJQVlA4IOwEAACQGwCdASpgAGAAPt1gpk+opSMiKdi8KRAbiWwAvrfakFyfLY26Q6Nsn0vbffzG+cp6Sf8zvre9BMDTerLz07rUSlHtjbc68UFfbRGNkZS1sreA+iWtBHLR96D7JhxgZ8zho93+sU9r13WSW9dVy45zL0XM52Y5CetrgLRlmN6JzqleJSu36UB9Q3nocxnxtbfIZwDAGD5O/9YoJAXNqOVCZ4ySfjCjSwfWDS8Cda9Cc3MsH6xCuHz1Ohn79iFlNtfcCy3dg6B73YSgqImOJBhUgpNw8YDF9NhGEBrRN42a0LmFaDyoAP79At6r8cVyntg/Z/LMtIVtskik+IkcK8GbKGumhdopWCMBleRzAcdYWUJzw0L9xB5p4J7xkp5qgcDd6l2lJUkIhZODptILGVBX6NgChD7iRPEfj47NTrLqfGOMAbvy0/dO3157Uqga7cJpuCrWjeZF00vUb5FQIA99rHEsAZxVm/QPENTPHeSLT1PEwRUNMtDkqRxiK9tiwaCXnO0c+98Qh4BNQVb1K3vNPl1iiu/hosnu4qlMI+wc5Ja5lP6qg7unDHhPFeoDswmOkrLDR5uriX4sS5oWF8FM0INLe59haSebWFWzAa9RtfRRwKpmVwWIe9qIfc+e7bRTm8bW7odbut0glfqCjwgV5ZqBTHB9gJS4Nl1m7LhLgyrZu1OZSamTh88QLUFt0pJNudPLoW7+9Ky/pYeKc4NMhxh5S5AK50HEg1qZqAR6/oh2c0wxq35Tpbsh3eoEUHCqpG6WZOB3HWC2CnVG8JJEsnf4vg7RSFXk5G9OGqiXKdyS10HnCZZTZnE9M28MBcyOZ/rLhMxvtNVRqPAHwnHQTuZyYmuwaoCF4CFDVjvWWX+3s9U2CVlrguwLM4iMG+7IfPIz5CaqXv3hRkR1O9GPpPY2PVr5G1hPgb/TewneosxKRunW6O96ScC346lFrL14wyO3akSXmnXQUQspIX0WTQLm0Ob6bemiEjf9YT6H90aBSHEOxLjs9LFsbNLlPAbg6apwpGGZgEKD3uhGX//kQLghz7Thm+pkwX5WdM/fAwMe4bd5mjWe3NDBYvB+Fk9XZwffFB9zxyUaXW8OOYf7MtVrV/0bSXYC5gMaNNBN8AeoxZ9UvKbI2ktdi2/xsqcbZf3kPcrnKCaoXoLSmE0S4soPmol4M9W1F8VrLOGSSBA+cVRxqlCLNZmLzFMcFf81U7rOOeF8I6kBLmc/95UhdWMCm3B27XkPD0Ey8+Jn4XGV7C2UfZNJr1f25ZrM4u9LVw3iGsJOGIFEI8mXYmUWnrEDPl4SpwaoPLemJkYDbo+s9SM3JHVBk5Sqh9dwUsdtlviPMcH/l9PFEwmyupJDHmA4+w3TU5PlEkClxPtRCnTV9pD9aIsIACzB3i6gg7mfZnQ82I5yws8uPdPORZbB4Pz+bVqg1OU8aYpABr8J1XPac8TUfZ+DQR+ocT+RcdaQxvd+tV+LPEly4uIYQNVLdXpe5jlsFFWkUn8q7gFWz9ZxIZkbFqYXAVmU9jL+xrVJ1pq5l+0dRsumBvwFpV4JVeDGK/RH8JUTeyIFkZO1ohAadLpKnLmYbsXnmZBbY7fa/dJeF7e1VkBG1Nz7y8ASPQJIGzpMXcsafi1Ndfrmi4cHW4nLwTcOmwYXw9wIijAeA/Kuxev1SjucYAA=",
  tennis: "UklGRkYEAABXRUJQVlA4IDoEAACwGQCdASpgAGAAPt1cpUyopSOiLVd+cRAbiWwAwFvkE2ygbQ3FhDltT08bhPnivRvvTG9AhCes3/a5ZhIpAlyiyEDttmiumRTqKP7LcNXJXZzow8VOOuyn/qi37cIFid0tnybmBxqm6Q80kcGpaKjKklg0tNRieUP2mutkfJp7r7hitJGFlWoPR7HWYsjfMMSqz/rtkz4//+RVsyW/cZIHv1ZeI8sTQy83s+Hnn63pc9SViqdsQbDX9SmOJgkMRHlE4rJcCKrGojfeV88aMJdD4Fwr6+5YAP767BZFwi+lYBNzwBzN2YtrnYdZ7l2yaAdYyIVirS+WlYLdIsstlstTf4Ifa/xvxzLMivsT5UmdGynPvzMCYBuIIWwuy+zJi+ICKmPO3RZebYerm5PG6B4wqvM7UTcqOmgnbdk1jUKa1EFQ/M5lbXuESYFR7tSXJlfAMDAfOcrJGQTedX7BNTA7o3crcWPjNs3TBzm5eJsPjFJFXEQjzAnwCZOvzKQQHpIssRZLY5gPhVFl1B1Jj6hz4hEm7P/F9EdIhvMN8lu0+bYq0Ccs4irUMrPz4uhd0Ygdw8mGrbXpSjL9mA+S/HEH8GU/fudk3HZpgS56kBi2enmmQ9pLDU1yJt4vedmroO8mdnpVAQ/0/nB/By1yzRkiTM0GgeCG1BH+84shEmTLsfhzyRg8L1VVWSnZFSEILs3udELG6CdkYhtDiCUg6ncGqfCbrVt01hiomWCr7vm34FQHFu1Mcqh6mGsSMGFYHrNaoKlHfUy+phXAyFbtnbUDcvWEMlMfes0HQD2fUtmB3oBOoQIK/+XS7qEwMrRsJ33+uIgsNRz4y4BCg052HTu1XSW2Tt689Cx4sl6SPiI2ZYDEDUZNQNaC8sAPh+AGWyjckAv3vCNToc8towv8M1HX2sgnTHDKzdciYiWxKwzOrEKAucMOvzpUj5GeC0QA3kKHHnKDNEfXwLhSMQ4ph2aBEpUdUXxEGoixRk2id4ddVVNGIKU0yOtxQIHKB3azBBjE/CER3gYCrbJbR0i9SOCp2n84tfjzw+Azw27MUQAt7f4oB6chtnolm3vKoYZl/rFV9CkZtofe4zVKDzn9aHmxuC9M5Mr+rToILLVsvJYQbdtOTsAwR0ZtXu1QstVKNNW2ecHc30UwIlxHCqvyEzam1P6RHtI0DppNe5nM9fpzuEimjiX5V2fZ08DMo/VM1v2ZWA3OGW4NkwZUPd2zmNuXUSkzPqRvQdkOEZnNK0JwO5BfOg/PyQPJsvmoVV7aALpgHFagMm4CqzxDQzMq8pEeXeAXZqNDxHRNSzz+hyXum2FvoSNU7SIiQHBT9AApji/OqPgJwQU9a8+U48Kk1M0ldQVZ5eoWBs+6wFiN4rQFU3jp8D0K1hVsiV3wi09ZZP4mSTL78lixYZEdDJYlaZ3ysOyj9u7y3rYAAA==",
};

const labels: Record<SportKind, string> = {
  football: "Football",
  basketball: "Basketball",
  tennis: "Tennis",
  "american-football": "NFL",
  hockey: "Hockey",
  cricket: "Cricket",
  mma: "UFC / MMA",
  rugby: "Rugby",
  "formula-1": "Formula 1",
};

/** Simple drawn icons for the sports added on 16 Dec 2026 (no picture files needed). */
function DrawnIcon({ sport }: { sport: "cricket" | "mma" | "rugby" | "formula-1" }) {
  if (sport === "cricket") {
    return (<g><rect x="9" y="4" width="5" height="18" rx="2" transform="rotate(30 11.5 13)" fill="#E9C46A" /><rect x="10.6" y="1.5" width="1.8" height="5" transform="rotate(30 11.5 4)" fill="#8D6E63" /><circle cx="18" cy="18" r="3.2" fill="#E63946" /></g>);
  }
  if (sport === "mma") {
    return (<g><path d="M7 9c0-3 2.5-5 5.5-5S18 6 18 9v4c0 2.5-2 4.5-4.5 4.5H11C8.8 17.5 7 15.7 7 13.5z" fill="#E63946" /><rect x="8.5" y="17.5" width="8" height="3.5" rx="1" fill="#F1FAEE" /><path d="M9.5 9.5h7" stroke="#9D0208" strokeWidth="1.2" /></g>);
  }
  if (sport === "rugby") {
    return (<g transform="rotate(-35 12 12)"><ellipse cx="12" cy="12" rx="9.5" ry="6" fill="#B5651D" /><path d="M5 12h14" stroke="#F1FAEE" strokeWidth="1" /><path d="M10 10.5v3M12 10.5v3M14 10.5v3" stroke="#F1FAEE" strokeWidth="1" /></g>);
  }
  return (<g>{Array.from({ length: 16 }, (_, index) => (<rect key={index} x={4 + (index % 4) * 4} y={4 + Math.floor(index / 4) * 4} width="4" height="4" fill={(index + Math.floor(index / 4)) % 2 ? "#111" : "#F1FAEE"} />))}<rect x="3.5" y="3.5" width="17" height="17" fill="none" stroke="#E63946" strokeWidth="1" /></g>);
}

export default function SportIcon({ sport, size = 28, className }: SportIconProps) {
  const style: CSSProperties = {
    display: "block",
    flexShrink: 0,
    width: size,
    height: size,
    objectFit: "contain",
    borderRadius: Math.max(4, size * 0.12),
  };

  if (sport === "cricket" || sport === "mma" || sport === "rugby" || sport === "formula-1") {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={style} role="img" aria-label={labels[sport]}>
        <DrawnIcon sport={sport} />
      </svg>
    );
  }
  // Hockey (22 Dec 2026): the same picture as Home's Hockey tab.
  const src = sport === "hockey" ? "/sports/hockey.webp"
    : `data:image/webp;base64,${sport === "american-football" ? icons.football : icons[sport]}`;
  return (
    <img
      src={src}
      alt={labels[sport]}
      width={size}
      height={size}
      className={className}
      style={style}
      loading="eager"
    />
  );
}
