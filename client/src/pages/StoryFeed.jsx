import Navigation from '../components/Navigation';

function StoryFeed() {
  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">
        <h1 className="text-4xl font-bold">Breaking Stories</h1>
        <div className="mt-8">
          <p>Stories will appear here</p>
        </div>
      </div>
    </>
  );
}

export default StoryFeed;
