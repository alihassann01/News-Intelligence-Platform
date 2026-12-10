import Navigation from '../components/Navigation';

function Home() {
  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">
        <h1 className="text-4xl font-bold">News Intelligence Platform</h1>
        <p className="mt-4">
          Track evolving news stories, identify conflicting claims, and access community-driven fact-checking.
        </p>
      </div>
    </>
  );
}

export default Home;
