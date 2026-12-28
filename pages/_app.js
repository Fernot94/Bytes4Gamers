import "../styles/globals.css";
import Head from "next/head";
import Menu from "../src/components/menu";
import Foot from "../src/components/foot";

function MyApp({ Component, pageProps }) {
  return (
    <div>
      <Head>
        <title>Bytes4Gamers</title>
      </Head>
      <Menu />
      <Component {...pageProps} />
      <Foot />
    </div>
  );
}

export default MyApp;
